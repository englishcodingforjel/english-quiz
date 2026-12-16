"use strict";
const el = id => document.getElementById(id);
const localDay = new Intl.DateTimeFormat("sv-SE");
const dayKey = date => localDay.format(date);
const shortDate = at => new Date(at).toLocaleString("ja-JP",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
const answers = () => Study.attempts.filter(a=>!a.action);
function accuracy(rows) {
    const graded=rows.filter(a=>!a.flash);
    return graded.length ? Math.round(100*graded.filter(a=>a.ok).length/graded.length)+"%" : "—";
}
function duration(rows) {
    const seconds = Math.round(rows.reduce((n,a)=>n+a.ms,0)/1000);
    return seconds<60 ? seconds+"秒" : Math.floor(seconds/60)+"分";
}
function node(tag,text) {
    const n=document.createElement(tag);
    n.textContent=text;
    return n;
}
function numbers(id,items) {
    el(id).replaceChildren(...items.map(([label,value])=>{
        const box=document.createElement("div");
        box.append(node("small",label),node("b",value));
        return box;
    }));
}
function renderHome() {
    const now=new Date(), key=dayKey(now), today=[], days=new Set();
    for(const a of Study.attempts){
        if(a.action)continue;
        const date=dayKey(a.at);
        if(date===key)today.push(a);
        days.add(date);
    }
    let streak=0;
    const d=new Date(now);
    if(!today.length) d.setDate(d.getDate()-1);
    while(days.has(dayKey(d))) {streak++;d.setDate(d.getDate()-1);}
    el("todayDate").textContent=now.toLocaleDateString("ja-JP",{month:"long",day:"numeric",weekday:"short"});
    el("todayTotal").textContent=today.length;
    el("goalText").textContent=" / "+Study.goal+" 問"+(today.length>=Study.goal?"　目標達成！":"");
    el("goalBar").max=Study.goal;
    el("goalBar").value=today.length;
    numbers("todayMetrics",[["今日の正答率",accuracy(today)],["解答時間",duration(today)],["連続学習",streak+"日"]]);
    const due=Study.due();
    const first=Array.from(Study.cards.values()).filter(Study.available).reduce((min,c)=>Math.min(min,c.due),Infinity);
    el("dueCount").textContent="今日の復習　"+due.length+"問";
    el("dueText").textContent=due.length ? "期限が来た問題を最大20問ずつ" :
        isFinite(first) ? "次回　"+shortDate(first) : "単語の解答から自動で予定を作ります";
    el("reviewNow").hidden=!due.length;
}
function drawAnswers(list,rows) {
    list.replaceChildren();
    if(!rows.length) list.append(node("li","該当する解答はありません。"));
    for(const a of rows) {
        const li=document.createElement("li");
        li.className=a.ok?"review-correct":"review-wrong";
        const info=[Study.labels[a.mode],shortDate(a.at),(a.ms/1000).toFixed(1)+"秒"];
        if(a.flash) info.push("暗記カード・自己評価");
        if(a.review) info.push("復習");
        if(a.hint) info.push("ヒント使用");
        if(a.near) info.push("惜しい");
        if(a.mode!=="reading") li.append(node("small",bookName(a)+"  #"+a.id.split(":")[1]));
        li.append(node("small",info.join(" · ")),node("strong",(a.ok?"○ ":"× ")+a.prompt));
        if(!a.ok && !a.flash) li.append(node("div","解答　"+(a.response||"未入力")+(a.timeout?"（時間切れ）":"")));
        li.append(node("div","正解　"+a.answer));
        const card=Study.cards.get(a.mode+":"+a.id);
        if(card?.last===a && Study.available(card)) li.append(node("small","次の復習　"+shortDate(card.due)));
        if(a.mode!=="grammar" && a.mode!=="reading" && !a.id.startsWith("grit")) {
            const link=node("button","単語詳細 ›");
            link.className="plain";
            link.onclick=()=>showWordById(a.id);
            li.append(link);
        }
        list.append(li);
    }
}
let limit=20;
function historyList() {
    const rows=answers().filter(a=>!el("onlyErrors").checked || !a.ok);
    drawAnswers(el("answerList"),rows.slice(-limit).reverse());
    el("moreAnswers").hidden=rows.length<=limit;
}
const bookNames=new Map();
function bookName(a) {
    if(a.mode==="reading") return "英文解釈";
    const file=a.id.split(":")[0];
    if(bookNames.has(file)) return bookNames.get(file);
    const book=Array.from(el("difficultySelect").options).find(opt=>opt.value===file);
    if(book) {bookNames.set(file,book.textContent.split("(")[0]);return bookNames.get(file);}
    const cat=file.split("_")[1];
    const button=document.querySelector('[data-category="'+cat+'"]');
    const title=button ? button.textContent.replace(button.querySelector("span").textContent,"").trim() : file;
    bookNames.set(file,title);
    return title;
}
function renderHistory() {
    const rows=answers();
    const schedule=new Map();
    for(const card of Study.cards.values()) {
        if(!Study.available(card))continue;
        const day=dayKey(Math.max(Date.now(),card.due));
        schedule.set(day,(schedule.get(day)||0)+1);
    }
    const forecast=el("forecast");
    forecast.replaceChildren();
    for(const [day,count] of [...schedule].sort().slice(0,7)){
        const line=node("div","");line.className="spread";
        line.append(node("span",day===dayKey(Date.now())?"今日まで":day),node("b",count+"問"));
        forecast.append(line);
    }
    if(!schedule.size) forecast.textContent="単語か文法を解くと予定が表示されます。";
    numbers("totals",[["累計解答",rows.length+"問"],["正答率",accuracy(rows)],["解答時間",duration(rows)]]);
    el("dailyGoal").value=Study.goal;
    const week=Array.from({length:7},(_,i)=>{
        const d=new Date();d.setDate(d.getDate()-6+i);
        return {date:d,count:rows.filter(a=>dayKey(a.at)===dayKey(d)).length};
    });
    const max=Math.max(Study.goal,...week.map(x=>x.count));
    el("week").replaceChildren(...week.map(({date,count})=>{
        const column=document.createElement("div"), bar=document.createElement("i");
        bar.style.height=(2+64*count/max)+"px";
        column.append(node("b",count),bar,node("span",(date.getMonth()+1)+"/"+date.getDate()));
        return column;
    }));
    function table(id,groups) {
        const root=el(id);root.replaceChildren();
        for(const [key,group] of groups) {
            const row=document.createElement("div");row.className="spread";
            row.append(node("span",key),node("b",group.length+"問　"+accuracy(group)));
            root.append(row);
        }
        if(!root.children.length) root.textContent="まだ記録がありません。";
    }
    table("modeStats",[...Object.entries(Study.labels).map(([m,label])=>[label,rows.filter(a=>!a.flash && a.mode===m)]),["暗記カード（自己評価）",rows.filter(a=>a.flash)]]);
    const books=new Map();
    for(const a of rows) {
        const name=bookName(a);
        if(!books.has(name)) books.set(name,[]);
        books.get(name).push(a);
    }
    table("bookStats",[...books].sort((a,b)=>b[1].length-a[1].length));
    historyList();
    Study.undo().then(old=>el("undoData").hidden=!old).catch(()=>{});
}
function returnHome() {
    Mastery.reset();
    clearInterval(timerInterval);
    window.speechSynthesis?.cancel();
    if(reviewQueue) {
        ({vocabDirection,answerMode,timeLimit}=reviewQueue);
        reviewQueue=null;
    }
    isGrammarMode=false;
    isWeakReviewSettings=false;
    showView("modeSelection");
    window.scrollTo(0,0);
}
async function startReview() {
    const btn=el("reviewNow");
    btn.disabled=true;
    try {
        const items=Study.due().slice(0,20).map(c=>c.last);
        if(!items.length) return renderHome();
        const names=[...new Set(items.map(a=>a.id.split(":")[0]))];
        const entries=(await Promise.all(names.map(name=>loadCsv(name)))).flat();
        const byId=new Map(entries.map(e=>[getWordId(e),e]));
        const selected=items.map(a=>byId.get(a.id));
        if(selected.some(e=>!e)) throw Error("復習対象の教材番号が見つかりません。教材を確認してください。");
        reviewQueue={items,vocabDirection,answerMode,timeLimit};
        quizEntries=selected;
        allEntries=entries.filter(e=>e.english);
        timeLimit=0;
        isWeakReviewSettings=false;
        initQuiz();
        window.scrollTo(0,0);
    } catch(e) {returnHome();alert(e.message);}
    finally {btn.disabled=false;}
}
el("reviewNow").onclick=startReview;
document.addEventListener("visibilitychange",()=>{
    if(!document.hidden && !views.modeSelection.classList.contains("hidden")) renderHome();
});
el("resultHome").onclick=returnHome;
document.querySelectorAll("[data-history]").forEach(b=>b.onclick=()=>{
    limit=20;el("backupMessage").textContent="";
    renderHistory();el("historyDialog").showModal();el("historyDialog").scrollTop=0;
});
const historyDialog=el("historyDialog");
el("closeHistory").onclick=()=>historyDialog.close();
// Older browsers lack native backdrop dismissal for dialogs.
if(!("closedBy" in historyDialog)){
    let down;
    function onBackdrop(event){
        const {left,right,top,bottom}=historyDialog.getBoundingClientRect();
        return event.target===historyDialog && (event.clientX<left || event.clientX>right ||
            event.clientY<top || event.clientY>bottom);
    }
    historyDialog.addEventListener("pointerdown",event=>{
        down=event.isPrimary && event.button===0 && onBackdrop(event) ? event : null;
    });
    historyDialog.addEventListener("pointercancel",()=>{down=null;});
    historyDialog.addEventListener("click",event=>{
        if(down && onBackdrop(event) && Math.hypot(event.clientX-down.clientX,event.clientY-down.clientY)<12)
            historyDialog.close();
        down=null;
    });
}
el("onlyErrors").onchange=()=>{limit=20;historyList();};
el("moreAnswers").onclick=()=>{limit+=20;historyList();};
el("dailyGoal").onchange=event=>{
    const n=Number(event.target.value);
    if(Number.isInteger(n)&&n>0&&n<=999) Study.setGoal(n);
    renderHistory();renderHome();
};
el("exportData").onclick=()=>{
    const file=new Blob([JSON.stringify(Study.snapshot())],{type:"application/json"});
    const link=document.createElement("a");
    link.href=URL.createObjectURL(file);
    link.download="English-v8-"+dayKey(Date.now())+".json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
async function replaceHistory(load,description) {
    const status=el("backupMessage");
    try {
        const data=await load();
        Study.validate(data);
        const count=data.attempts.filter(a=>!a.action).length;
        if(!confirm(description+"\n現在の"+answers().length+"問分を"+count+"問分に置き換えます。直前の状態だけを退避します。"))return;
        await Study.restore(data);
        Continuity.clear();Continuity.home();
        renderHistory();renderHome();updateWeakCountDisplay();
        status.textContent="完了しました。現在の記録は"+count+"問です。";
    } catch(e) {status.textContent="変更できませんでした。"+e.message;}
}
el("importData").onclick=()=>el("backupFile").click();
el("backupFile").onchange=event=>{
    const file=event.target.files[0];
    event.target.value="";
    if(file) replaceHistory(async()=>JSON.parse(await file.text()),"ファイルから復元しますか？");
};
el("undoData").onclick=()=>replaceHistory(Study.undo,"直前の状態に戻しますか？");
el("eraseData").onclick=()=>replaceHistory(()=>({...Study.snapshot(),attempts:[]}),"v8の履歴と復習予定を削除しますか？");
setInterval(()=>{if(!views.modeSelection.classList.contains("hidden")) renderHome();},30000);
