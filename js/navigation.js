"use strict";

/**
 * 開始ボタンの状態をリセット
 * @param {HTMLElement} btn - リセットするボタン要素
 */
function resetStartButton(btn) {
    if (btn) {
        btn.disabled = false;
        btn.textContent = "開始";
    }
}

/**
 * スクロールロックの状態を更新
 * @param {boolean} shouldLock - ロックするかどうか
 */
function updateScrollLock(shouldLock) {
    if (shouldLock && !isGrammarMode) {
        document.body.classList.add("scroll-lock");
    } else {
        document.body.classList.remove("scroll-lock");
    }
}

/**
 * お知らせリストを表示する
 */
async function renderAnnouncements() {
    const announcementList = document.getElementById("announcementList");
    if (!announcementList) return;
    
    announcements = await loadAnnouncements();
    el("noticeDate").textContent="";
    el("olderNotices").hidden=true;
    el("olderList").replaceChildren();
    
    if (announcements === null) {
        announcementList.innerHTML = '<li style="padding: 10px; color: var(--red); font-size: 0.85rem; text-align: center;">お知らせを読み込めませんでした</li>';
        return;
    }
    
    if (announcements.length === 0) {
        announcementList.innerHTML = '<li style="padding: 10px; color: var(--text-muted); font-size: 0.85rem; text-align: center;">現在お知らせはありません</li>';
        return;
    }
    
    const stamp=date=>Date.UTC(...date.split("/").map((n,i)=>Number(n)-(i===1?1:0)));
    announcements.sort((a,b)=>stamp(b.date)-stamp(a.date));
    const latest=announcements[0].date;
    el("noticeDate").textContent=latest+" 更新";
    announcementList.replaceChildren();
    for(const {date,content} of announcements){
        const item=node("li","");
        if(date!==latest)item.append(node("small",date));
        const body=node("span",content);
        body.className="announcement-content";
        item.append(body);
        (date===latest?announcementList:el("olderList")).append(item);
    }
    el("olderNotices").hidden=!el("olderList").childElementCount;
}

// ==================== ビュー管理 ====================

/**
 * タイトルを更新
 * @param {string} viewName - 現在のビュー名
 */
function updateTitle(viewName) {
    if(viewName==="listening"){topTitle.textContent="リスニング";return;}
    if(viewName==="cards"){topTitle.textContent="暗記カード";return;}
    if(viewName==="mastery"){topTitle.textContent="単語学習";return;}
    if(viewName==="modeSelection") { topTitle.textContent="学習ホーム"; return; }
    const isGrammarView = GRAMMAR_VIEWS.includes(viewName) || (viewName === "quiz" && isGrammarMode);
    if (viewName === "interpretationGame") {
        topTitle.textContent = "英文解釈ゲーム";
        return;
    }
    topTitle.textContent = isGrammarView ? "英文法クイズ" : "英単語クイズ";
}

/**
 * 指定したビューを表示し、他を隠す
 * @param {string} name - 表示するビューの名前
 */
function showView(name) {
    if (name !== "quiz") {
        topScore.textContent = "";
        window.confetti?.reset?.();
    }
    if (name === "quiz" || name === "result" || name === "modeSelection") window.scrollTo(0,0);
    Object.keys(views).forEach(v => {
        if (views[v]) views[v].classList.add("hidden");
    });
    if (views[name]) views[name].classList.remove("hidden");
    
    progressBarContainer.classList.toggle("hidden", name !== "quiz");
    updateScrollLock(name === "quiz");
    
    if (name === "menu") updateVocabMenuMode();
    if (name === "menu" || name === "vocabStudySelection") updateWeakCountDisplay();
    if (name === "modeSelection") { renderAnnouncements(); renderHome(); }
    
    el("goHome").hidden=["password","modeSelection"].includes(name);
    if(name==="modeSelection")Continuity.home();
    window.scrollTo(0,0);
    updateTitle(name);
}

/**
 * 戻る/リスタート処理（共通）
 */
function handleBackToMenu() {
    if (Mastery.active) return Mastery.finish();
    if (reviewQueue) return returnHome();
    window.speechSynthesis.cancel();
    clearInterval(timerInterval);
    
    if (isGrammarMode) {
        resetStartButton(document.getElementById("grammarStartBtn"));
        showView("grammarMenu");
    } else {
        resetStartButton(document.getElementById("startBtn"));
        showView("menu");
    }
}

function updateVocabMenuMode() {
    const menu = document.getElementById("menuView");
    if (!menu) return;
    
    menu.classList.toggle("weak-review-settings", isWeakReviewSettings);
    const extras=el("quizExtras");
    extras.onchange=()=>{
        extras.querySelector("summary").textContent="音声"+(el("voiceToggleCheck").checked?"オン":"オフ")+
            (isWeakReviewSettings?"":el("weakModeCheck").checked?" ・ 苦手モード中":" ・ 苦手モード設定");
    };
    extras.onchange();
}

function openVocabStudyMenu(useWeakReview) {
    isGrammarMode = false;
    isWeakReviewSettings = useWeakReview;
    
    const weakModeCheck = document.getElementById("weakModeCheck");
    if (weakModeCheck) {
        weakModeCheck.checked = useWeakReview;
        if (typeof weakModeCheck.onchange === "function") {
            weakModeCheck.onchange();
        }
    }
    
    showView("menu");
}
