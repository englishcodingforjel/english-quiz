"use strict";
// Load the large example dictionary only for details or sentence listening.
let notesRequest;
function ensureNotes(){
    if(window.WORD_NOTES)return Promise.resolve();
    if(!notesRequest)notesRequest=new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src="word-data.js";
        script.onload=resolve;
        script.onerror=()=>{notesRequest=null;reject(Error("単語の詳細を読み込めませんでした。"));};
        document.head.append(script);
    });
    return notesRequest;
}
const Continuity=(()=>{
    const button=el("continueStudy"),key="continue";
    const handlers={};
    const clear=()=>previewStorage.removeItem(key);
    function save(type,label,index,total,state={}){
        if(index>=total)return clear();
        try{previewStorage.setItem(key,JSON.stringify({type,label,index,total,state}));}
        catch{clear();el("storageWarning").hidden=false;el("storageWarning").textContent="途中位置を保存できません。空き容量を確認してください。";}
    }
    function canResume(s){
        if(s.type==="reading" && el("selectInterpretationGameBtn").disabled)return false;
        if(s.type==="quiz" && el("selectGrammarBtn").disabled &&
           (s.state.isGrammarMode || s.state.review?.includes("grammar")))return false;
        return !!handlers[s.type];
    }
    function home(){
        const s=readStoredObject(key);
        button.hidden=!canResume(s);
        if(!button.hidden)el("continueLabel").textContent=s.label+"　"+(s.index+1)+" / "+s.total;
    }
    function quiz(){
        const label=reviewQueue?"今日の復習":Mastery.active?"習得率マップ":isGrammarMode?"英文法":isWeakReviewSettings?"苦手単語":"単語クイズ";
        save("quiz",label,sessionLog.length,quizEntries.length,{
            ids:quizEntries.map(getWordId),log:sessionLog.map(a=>a.uid),
            review:reviewQueue?.items.map(a=>a.mode),map:Mastery.active?Mastery.position():null,
            isGrammarMode,isWeakReviewSettings,currentGrammarCategory,vocabDirection,answerMode,timeLimit,
            weak:el("weakModeCheck").checked
        });
    }
    handlers.quiz=async({state:s})=>{
        const files=[...new Set(s.ids.map(id=>id.split(":")[0]))];
        const rows=(await Promise.all(files.map(f=>loadCsv(f)))).flat();
        const byId=new Map(rows.map(e=>[getWordId(e),e]));
        const entries=s.ids.map(id=>byId.get(id));
        const history=new Map(Study.attempts.map(a=>[a.uid,a]));
        const log=s.log.map(id=>history.get(id));
        if(!entries.every(Boolean)||!log.every(Boolean))throw Error("教材または履歴が変更されています。学習を選び直してください。");
        if(s.review)reviewQueue={items:s.review.map(mode=>({mode})),vocabDirection,answerMode,timeLimit};
        else if(s.map)await Mastery.restore(s.map);
        else if(s.isGrammarMode)await openGrammarCategory(s.currentGrammarCategory);
        else el("weakModeCheck").checked=s.weak;
        ({isGrammarMode,isWeakReviewSettings,vocabDirection,answerMode,timeLimit}=s);
        if(!s.review&&!s.map&&!s.isGrammarMode)el("weakModeCheck").onchange();
        allEntries=rows.filter(e=>e.english);
        quizEntries=entries;
        initQuiz(log);
    };
    handlers.cards=async()=>{
        showView("cards");await el("deckResume").onclick();
    };
    handlers.reading=({state:s,index})=>{
        showView("interpretationGame");
        openSyntaxStage(s.stage);
        startInterpretationQuestionSet(s.id,index,s.memory);
    };
    button.onclick=async()=>{
        const s=readStoredObject(key);
        if(!canResume(s))return;
        button.disabled=true;
        try{await handlers[s.type](s);}
        catch(error){returnHome();alert(error.message);}
        finally{button.disabled=false;}
    };
    el("goHome").onclick=()=>{
        if(!views.cards.classList.contains("hidden"))el("deckStop").click();
        if(!views.listening.classList.contains("hidden"))el("earStop").click();
        clearTimeout(speechTimer);
        returnHome();
    };
    return {save,quiz,clear,home,handlers};
})();
