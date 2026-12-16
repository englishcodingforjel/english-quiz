"use strict";

const Mastery=(()=>{
    const states={mastered:"習得済み",learning:"学習中",weak:"苦手",new:"未学習"};
    const book=el("mapBook"),range=el("mapRange"),list=el("mapList");
    let rows=[], groups=[], selected=[], origin="modeSelection",filter="all",showWords=false,limit=50,previous=null;
    for(const o of el("difficultySelect").options) {
        if(o.value && o.value!=="grit2500.csv") book.add(o.cloneNode(true));
    }
    const preferred=previewStorage.getItem("mapBook")||"target1900.csv";
    if([...book.options].some(o=>o.value===preferred))book.value=preferred;

    function state(entry) {
        const id=getWordId(entry), stat=Study.stats[id];
        if(Study.weak.has(id))return "weak";
        if(!stat)return "new";
        return stat.testStreak>=3?"mastered":"learning";
    }
    function totals(entries){
        const counts={mastered:0,learning:0,weak:0,new:0};
        for(const e of entries)counts[state(e)]++;
        return counts;
    }
    function bar(counts){
        const b=node("span","");b.className="statusBar";
        for(const key of Object.keys(states)){
            if(!counts[key])continue;
            const seg=node("i","");seg.dataset.state=key;
            seg.style.flex=String(counts[key]);b.append(seg);
        }
        return b;
    }
    function statusLabel(key){
        const label=node("span",states[key]);
        label.className="mapStatus";label.dataset.state=key;
        return label;
    }
    function summary(){
        const counts=totals(rows);
        const heading=node("div","");heading.className="spread";
        heading.append(node("strong",(100*counts.mastered/rows.length).toFixed(1)+"%"),node("span",counts.mastered+" / "+rows.length+"語 習得"));
        const legend=node("div","");legend.className="mapLegend";
        for(const key of Object.keys(states)){
            const item=node("div","");
            item.append(statusLabel(key),node("b",counts[key]+"語"));
            legend.append(item);
        }
        el("mapSummary").replaceChildren(heading,bar(counts),legend);
    }
    function label(group){return group[0].number+"〜"+group.at(-1).number;}
    function ranges(){
        groups.forEach((group,i)=>{
            const counts=totals(group);
            if(filter!=="all"&&!counts[filter])return;
            const button=node("button","");button.className="mapBlock";
            const line=node("span","");line.className="spread";
            line.append(node("b",label(group)),node("span",filter==="all"?counts.mastered+" / "+group.length+"語 習得":states[filter]+" "+counts[filter]+"語"));
            button.append(line,bar(counts));
            button.onclick=()=>{range.value=String(i);showWords=true;update();el("mapControls").scrollIntoView({block:"start"});};
            list.append(button);
        });
    }
    function words(){
        for(const entry of selected.slice(0,limit)){
            const stat=Study.stats[getWordId(entry)];
            const btn=node("button","");btn.className="mapWord";
            const info=node("span","");
            info.append(node("b",entry.english),node("small",formatMeaning(entry)));
            const result=node("span","");
            result.append(statusLabel(state(entry)),node("small",stat?.tests?Math.round(stat.passed/stat.tests*100)+"%・"+stat.tests+"問":"クイズ未解答"));
            btn.append(node("small",String(entry.number)),info,result);
            btn.onclick=()=>showWord(entry);
            list.append(btn);
        }
        el("mapMore").hidden=selected.length<=limit;
    }
    function update(reset=true){
        if(reset)limit=50;
        const group=range.value==="all"?rows:groups[Number(range.value)];
        const counts=totals(group);
        selected=group.filter(e=>filter==="all"||state(e)===filter);
        const filters=el("mapFilter");filters.replaceChildren();
        for(const [key,title] of Object.entries({all:"すべて",...states})){
            const btn=node("button",title);
            btn.append(node("b",key==="all"?group.length:counts[key]));
            btn.setAttribute("aria-pressed",String(filter===key));
            btn.onclick=()=>{filter=key;update();};
            filters.append(btn);
        }
        el("mapStart").disabled=!selected.length;
        el("mapStart").textContent=selected.length?Math.min(selected.length,20)+"問スタート":"対象なし";
        el("mapMatch").textContent=(showWords?"単語一覧":"100語ごとの範囲")+"・"+selected.length+"語";
        el("mapSwitch").textContent=showWords?"範囲一覧へ":"単語一覧 ›";
        list.replaceChildren();
        el("mapMore").hidden=true;
        if(showWords) words(); else ranges();
        if(!selected.length)list.append(node("p","この条件に当てはまる単語はありません。"));
    }
    async function load(){
        const file=book.value;
        el("mapControls").hidden=true;
        el("mapSummary").textContent="読み込み中…";
        try{
            const data=await loadCsv(file);
            if(book.value!==file)return;
            rows=data;
            previewStorage.setItem("mapBook",file);
            groups=[];range.replaceChildren(new Option("教材全体","all"));
            for(let i=0;i<rows.length;i+=100){
                const group=rows.slice(i,i+100);
                range.add(new Option(label(group),String(groups.length)));groups.push(group);
            }
            filter="all";showWords=false;
            summary();update();el("mapControls").hidden=false;
        } catch(e){el("mapSummary").textContent=e.message;}
    }
    function reset(){
        if(!previous)return;
        ({vocabDirection,answerMode,timeLimit}=previous);
        previous=null;
    }
    function finish(){
        clearInterval(timerInterval);
        window.speechSynthesis?.cancel();
        reset();showView("mastery");summary();update();window.scrollTo(0,0);
    }
    document.querySelectorAll("[data-map]").forEach(btn=>btn.onclick=()=>{
        origin=btn.closest("section").id==="modeSelectionView"?"modeSelection":"vocabStudySelection";
        showView("mastery");window.scrollTo(0,0);load();
    });
    book.onchange=load;
    range.onchange=()=>{showWords=range.value!=="all";update();};
    el("mapSwitch").onclick=()=>{showWords=!showWords;if(!showWords)range.value="all";update();};
    el("mapBack").onclick=()=>{showView(origin);window.scrollTo(0,0);};
    el("mapMore").onclick=()=>{limit+=50;update(false);};
    el("mapStart").onclick=()=>{
        if(!selected.length||previous)return;
        previous={vocabDirection,answerMode,timeLimit};
        isGrammarMode=false;isWeakReviewSettings=false;
        const mode=el("mapMode").value;
        vocabDirection=mode==="enToJa"?mode:"jaToEn";
        answerMode=mode==="typing"?"typing":"choice";
        timeLimit=0;allEntries=rows;
        quizEntries=shuffleArray([...selected]).slice(0,20);
        initQuiz();
    };
    function position(){return {book:book.value,range:range.value,filter,showWords,mode:el("mapMode").value};}
    async function restore(s){
        book.value=s.book;await load();origin="modeSelection";
        range.value=s.range;filter=s.filter;showWords=s.showWords;el("mapMode").value=s.mode;
        previous={vocabDirection,answerMode,timeLimit};
    }
    return {position,restore,get active(){return !!previous;},finish,reset,state};
})();
