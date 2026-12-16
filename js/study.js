"use strict";

const Study = (() => {
    const labels = {enToJa:"英 → 日", jaToEn:"日 → 英", typing:"書き取り", grammar:"文法", reading:"英文解釈"};
    const attempts = [], cards = new Map(), weak = new Set(), stats = Object.create(null);
    const files = new Set([...getVocabFileNames(), ...Array.from(document.querySelectorAll("[data-category]"), b => "grammar_"+b.dataset.category+"_fill.csv")]);
    const intervals = [1,3,7,14,30,60];
    let db, started, hint, goal = 20;
    const store = "answers";
    // Persist a short recovery journal until IndexedDB commits each answer.
    const journal = "english-v8:pending:";
    function pendingKeys() {
        return Object.keys(localStorage).filter(k=>k.startsWith(journal));
    }
    function warning(error) {
        console.error(error);
        const banner = document.getElementById("storageWarning");
        banner.hidden = false;
        banner.textContent = "履歴を端末に保存できません。閉じる前にホームで履歴を書き出してください。";
    }
    function transaction(action) {
        return new Promise((resolve,reject)=>{
            const tx = db.transaction([store,"meta"],"readwrite");
            tx.oncomplete = resolve;
            tx.onabort = () => reject(tx.error || Error("保存に失敗しました"));
            try { action(tx.objectStore(store),tx.objectStore("meta")); }
            catch(e) { tx.abort(); reject(e); }
        });
    }
    function read(name,key) {
        return new Promise((resolve,reject)=>{
            const s = db.transaction(name).objectStore(name);
            const r = key ? s.get(key) : s.getAll();
            r.onsuccess = () => resolve(r.result);
            r.onerror = () => reject(r.error);
        });
    }
    async function open() {
        db = await new Promise((resolve,reject)=>{
            const req = indexedDB.open("English-v8-learning",1);
            req.onupgradeneeded = () => {
                req.result.createObjectStore(store,{autoIncrement:true});
                req.result.createObjectStore("meta");
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        goal = await read("meta","goal") || 20;
        const saved=await read(store);
        const pending=pendingKeys();
        if(pending.length) {
            const committed=new Set(saved.map(a=>a.uid));
            const missing=pending.map(k=>JSON.parse(localStorage.getItem(k)))
                .filter(a=>a && !committed.has(a.uid)).sort((a,b)=>a.at-b.at || a.order-b.order);
            validate({format:"english-learning-v8",version:1,goal,attempts:missing});
            await transaction(s=>missing.forEach(a=>s.add(a)));
            saved.push(...missing);
            pending.forEach(k=>localStorage.removeItem(k));
        }
        for(const a of saved) apply(a);
    }
    const ready = open().catch(warning);
    function nextCard(old,a) {
        const previous = old?.level || 0;
        // Early repetition cannot advance a long interval.
        const early = old && a.at < old.due;
        const slow = a.ms > (a.mode==="typing" ? 20000 : a.mode==="grammar" ? 45000 : 10000);
        const level = !a.ok ? 0 : a.hint ? 1 : early ? Math.max(1,previous) :
            slow ? Math.max(1,previous) : Math.min(previous+1,intervals.length);
        const date = new Date(a.at);
        if(level) date.setDate(date.getDate()+intervals[level-1]);
        else date.setMinutes(date.getMinutes()+10);
        const due = early && a.ok ? Math.min(old.due,date.getTime()) : date.getTime();
        return {level:early && a.ok && !previous ? 0 : level,due,last:a};
    }
    function apply(a) {
        attempts.push(a);
        if(a.action==="remove"){weak.delete(a.id);return;}
        if(a.mode==="reading") return;
        const key = a.mode+":"+a.id;
        cards.set(key,nextCard(cards.get(key),a));
        if(a.mode==="grammar") return;
        const s = stats[a.id] ||= {attempts:0,correct:0,streak:0};
        s.attempts++;
        s.correct += Number(a.ok);
        s.streak = a.ok ? s.streak+1 : 0;
        s.lastStudiedAt = new Date(a.at).toISOString();
        if(!a.ok || a.hint) s.testStreak=0;
        else if(!a.flash) s.testStreak=(s.testStreak||0)+1;
        if(!a.flash){
            s.tests=(s.tests||0)+1;
            s.passed=(s.passed||0)+Number(a.ok);
        }
        if(!a.ok) weak.add(a.id);
        if(s.testStreak>=3) weak.delete(a.id);
        if((a.weakReview || a.review) && s.streak>=3) weak.delete(a.id);
    }
    function append(a) {
        a.uid=crypto.randomUUID?.() || Date.now()+"-"+Math.random();
        a.order=attempts.length;
        const key=journal+a.uid;
        apply(a);
        try { localStorage.setItem(key,JSON.stringify(a)); }
        catch(e) { warning(e); }
        transaction(s=>s.add(a)).then(()=>localStorage.removeItem(key)).catch(warning);
    }
    function begin() {started=performance.now(); hint=false;}
    function record(mode,id,ok,prompt,answer,response,flags={}) {
        const a = {mode,id,at:Date.now(),ms:Math.min(300000,Math.max(0,Math.round(performance.now()-started))),
            ok, prompt,answer,response,hint, ...flags};
        append(a);
        return a;
    }
    function quiz(entry,ok,index,near=false,timeout=false) {
        const mode = isGrammarMode ? "grammar" : shouldUseTypingMode() ? "typing" : vocabDirection;
        const answer = isGrammarMode ? entry.correct : mode==="enToJa" ? formatMeaning(entry) : entry.english;
        const response = mode==="typing" ? typingAnswerInput.value : choiceButtons[index]?.textContent || "";
        const wrongId = !ok && !isGrammarMode && index>=0 ? getWordId(currentChoicesData[index].entry) : "";
        const wasWeak=weak.has(getWordId(entry));
        const a = record(mode,getWordId(entry),ok,questionWord.textContent,answer,response,
            {near,timeout,wrongId,weakReview:isWeakReviewSettings,review:!!reviewQueue});
        sessionLog.push(a);
        Continuity.quiz();
        document.getElementById("quizDetail").hidden=isGrammarMode || entry.sourceFile==="grit2500.csv";
        if(wasWeak && !weak.has(a.id)) graduatedWeakWords.push(entry);
    }
    function available(card){
        return card.last.mode!=="grammar" || !document.getElementById("selectGrammarBtn").disabled;
    }
    function due(now=Date.now()) {
        return Array.from(cards.values()).filter(c=>c.due<=now && available(c))
            .sort((a,b)=>a.level-b.level || a.due-b.due);
    }
    function snapshot() {
        return {format:"english-learning-v8",version:1,goal,attempts:[...attempts]};
    }
    function validId(id) {
        if(typeof id!=="string" || !/^[\w]+\.csv:[1-9]\d{0,6}$/.test(id)) return false;
        return files.has(id.split(":")[0]);
    }
    function validate(data) {
        const fail = () => {throw Error("このファイルは有効なv8学習履歴ではありません。");};
        if(!["english-learning-v3","english-learning-v4","english-learning-v5","english-learning-v7","english-learning-v8"].includes(data?.format) || data.version!==1 || !Array.isArray(data.attempts) ||
           !Number.isInteger(data.goal) || data.goal<1 || data.goal>999) fail();
        for(const a of data.attempts) {
            if(!a || !Number.isSafeInteger(a.at) || a.at<=0 || a.at>Date.now()+86400000) fail();
            if(a.action==="remove" && validId(a.id)) continue;
            if(a.action || typeof a.mode!=="string" || !Object.hasOwn(labels,a.mode) ||
               !Number.isInteger(a.ms) || a.ms<0 || a.ms>300000 || typeof a.ok!=="boolean" ||
               ["answer","prompt","response"].some(k=>typeof a[k]!=="string" || a[k].length>5000) ||
               ["hint","near","timeout","weakReview","review","flash"].some(k=>k in a && typeof a[k]!=="boolean") ||
               (a.wrongId && !validId(a.wrongId))) fail();
            if(a.mode==="reading") {
                if(typeof a.id!=="string" || !/^stage\d+Pattern\d+:\d+$/.test(a.id)) fail();
            } else if(!validId(a.id) || a.id.startsWith("grammar_")!==(a.mode==="grammar")) fail();
        }
    }
    async function restore(data) {
        validate(data);
        const old = snapshot();
        await transaction((s,m)=>{
            m.put(old,"undo");
            s.clear();
            for(const a of data.attempts) s.add(a);
            m.put(data.goal,"goal");
        });
        pendingKeys().forEach(k=>localStorage.removeItem(k));
        attempts.length=0; cards.clear(); weak.clear();
        for(const id of Object.keys(stats)) delete stats[id];
        goal=data.goal;
        data.attempts.forEach(apply);
    }
    return {available,ready,labels,attempts,stats,weak,cards,begin,quiz,record,due,nextCard,snapshot,validate,restore,
        markHint(){hint=true;}, remove(id){append({action:"remove",at:Date.now(),id});},
        get goal(){return goal;}, setGoal(n){goal=n;transaction((s,m)=>m.put(n,"goal")).catch(warning);},
        undo:()=>read("meta","undo")};
})();
let sessionLog = [], reviewQueue = null;
