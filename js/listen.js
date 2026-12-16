"use strict";
(()=>{
    const ui=id=>el("ear"+id);
    const book=ui("Book"),mode=ui("Mode"),from=ui("From"),to=ui("To");
    for(const o of el("difficultySelect").options)if(o.value&&!o.value.startsWith("grit"))book.add(o.cloneNode(true));
    let rows=[],list=[],index,wrong,answered,stream,paused,epoch=0,timer,utterance;
    const item=()=>list[index];
    const prefs=["Book","Mode","From","To","Rate","Times","Gap"];
    function stop(){
        epoch++;clearTimeout(timer);clearTimeout(speechTimer);
        window.speechSynthesis?.cancel();utterance=null;
    }
    function screen(id){
        stop();
        for(const name of ["Setup","Play","Done"])ui(name).hidden=name!==id;
        window.scrollTo(0,0);
    }
    function selected(){
        return rows.filter(e=>e.number>=+from.value&&e.number<=+to.value&&
            (mode.value!=="sentence"||window.WORD_NOTES[e.english]?.en));
    }
    async function count(){
        const settings=ui("Extras").querySelector("summary");
        settings.textContent="再生設定　"+ui("Rate").value+"倍 ・ "+ui("Times").value+"回 ・ "+ui("Gap").value+"秒"+(ui("Shuffle").checked?" ・ ランダム":"");
        if(mode.value==="sentence"&&!window.WORD_NOTES){
            ui("Start").disabled=true;ui("Info").textContent="例文を読み込み中…";
            try{await ensureNotes();}catch(error){ui("Info").textContent=error.message;return;}
        }
        const valid=from.value&&to.value&&from.checkValidity()&&to.checkValidity()&&+from.value<=+to.value;
        const n=valid?selected().length:0;
        ui("Info").textContent=n?n+"語　端末の読み上げ音声を使用します。":"1〜"+rows.length+"の範囲で指定してください。";
        ui("Start").disabled=!n;
    }
    async function load(s={}){
        const file=book.value;
        rows=[];ui("Start").disabled=true;
        try{
            const data=await loadCsv(file);
            if(book.value!==file)return;
            rows=data;from.max=to.max=data.length;
            from.value=s.From||1;to.value=s.To||20;count();
        }catch(e){ui("Info").textContent=e.message;}
    }
    let origin="vocabStudySelection";
    el("homeListen").onclick=el("openAudio").onclick=async ev=>{
        origin=ev.currentTarget.id==="homeListen"?"modeSelection":"vocabStudySelection";
        showView("listening");screen("Setup");
        const s=readStoredObject("listening");
        for(const k of prefs)if(s[k])ui(k).value=s[k];
        ui("Shuffle").checked=!!s.shuffle;
        await load(s);
    };
    ui("Extras").onchange=count;
    book.onchange=()=>load();
    from.oninput=to.oninput=mode.onchange=count;
    ui("Exit").onclick=()=>showView(origin);
    ui("Reset").onclick=ui("Stop").onclick=()=>screen("Setup");
    ui("Start").onclick=()=>{
        const s=Object.fromEntries(prefs.map(k=>[k,ui(k).value]));
        s.shuffle=ui("Shuffle").checked;
        previewStorage.setItem("listening",JSON.stringify(s));
        const entries=selected();
        start(s.shuffle?shuffleArray(entries):entries);
    };
    function checkpoint(at){
        Continuity.save("listening",mode.selectedOptions[0].text.split("（")[0],at,list.length,
            {ids:list.map(e=>e.number),wrong:wrong.map(e=>e.number)});
    }
    Continuity.handlers.listening=async({state:s,index:at})=>{
        await el("homeListen").onclick({currentTarget:el("homeListen")});
        if(mode.value==="sentence")await ensureNotes();
        const lookup=new Map(rows.map(e=>[e.number,e]));
        list=s.ids.map(n=>lookup.get(n));wrong=s.wrong.map(n=>lookup.get(n));
        if(!list.every(Boolean)||!wrong.every(Boolean))throw Error("教材が変更されています。");
        index=at;stream=mode.value==="stream";screen("Play");render();
    };
    function start(entries){
        if(!entries.length)return;
        list=entries;wrong=[];index=0;stream=mode.value==="stream";screen("Play");render();
    }
    function pause(){
        stop();paused=true;ui("Replay").textContent=stream?"▶ 再開":"▶ もう一度聞く";
    }
    function play(){
        stop();paused=false;ui("Error").textContent="";
        const run=epoch,e=item(),sentence=mode.value==="sentence";
        ui("Replay").textContent=stream?"Ⅱ 一時停止":"▶ もう一度聞く";
        const queue=[];
        for(let i=0;i<+ui("Times").value;i++){
            queue.push([sentence?WORD_NOTES[e.english].en:e.english,"en-US"]);
            if(stream)queue.push([e.meanings.join("、"),"ja-JP"]);
        }
        function fail(){
            if(run!==epoch)return;
            pause();ui("Error").textContent="再生できません。端末の英語・日本語の読み上げ音声を確認して再試行してください。";
        }
        function say(){
            if(run!==epoch)return;
            if(!queue.length){if(stream)next();return;}
            const [text,lang]=queue.shift();
            try{
                const synth=window.speechSynthesis;
                const u=utterance=new SpeechSynthesisUtterance(text);
                u.lang=lang;u.rate=+ui("Rate").value;
                const voice=synth.getVoices().find(v=>v.lang.replace("_","-")===lang);
                if(voice)u.voice=voice;
                u.onerror=fail;
                u.onend=()=>{
                    if(run!==epoch)return;
                    clearTimeout(timer);
                    timer=setTimeout(say,1000*Number(ui("Gap").value));
                };
                timer=setTimeout(fail,Math.max(20000,text.length*600/u.rate));
                synth.speak(u);
            }catch{fail();}
        }
        say();
    }
    ui("Replay").onclick=()=>stream&&!paused?pause():play();
    function render(){
        const e=item(),dict=mode.value==="dict",ja=mode.value==="ja";
        answered=false;checkpoint(index);
        ui("Progress").textContent=(index+1)+" / "+list.length;
        ui("Bar").max=list.length;ui("Bar").value=index+1;
        ui("Task").textContent=stream?e.english:({ja:"聞こえた単語の意味は？",en:"聞こえた単語は？",dict:"英語を書き取ろう",sentence:"例文に出てくる単語の原形・見出しは？"})[mode.value];
        ui("Feedback").textContent=stream?e.meanings.join("、"):"";
        ui("Options").replaceChildren();
        ui("Form").hidden=!dict;ui("Text").value="";
        ui("Pass").hidden=stream;
        ui("Detail").hidden=ui("Next").hidden=ui("Prev").hidden=!stream;
        ui("Prev").disabled=index===0;
        ui("Next").textContent=index===list.length-1?"結果へ":"次へ ›";
        if(!stream&&!dict){
            const words=text=>" "+text.toLowerCase().replace(/[^a-z0-9]+/g," ").trim()+" ";
            const sentence=mode.value==="sentence"?words(WORD_NOTES[e.english].en):"";
            const exclude=sentence?other=>sentence.includes(words(other.english)):null;
            for(const p of buildChoices(e,rows,ja?"enToJa":"jaToEn",exclude)){
                const b=node("button",ja?p.display:p.entry.english);b.className="secondary";
                b.onclick=()=>answer(p.entry===e,b.textContent,p.entry);
                ui("Options").append(b);
            }
        }
        window.scrollTo(0,0);if(!stream)Study.begin();play();
    }
    function answer(ok,response,pick){
        if(answered||stream)return;
        stop();answered=true;
        const e=item(),ja=mode.value==="ja",dict=mode.value==="dict",sentence=mode.value==="sentence";
        if(!ok)wrong.push(e);
        const prompt=sentence?WORD_NOTES[e.english].en:e.english;
        Study.record(ja?"enToJa":dict?"typing":"jaToEn",getWordId(e),ok,"【"+mode.selectedOptions[0].text+"】"+prompt,
            ja?formatMeaning(e):e.english,response,{wrongId:!ok&&pick?getWordId(pick):""});
        checkpoint(index+1);
        ui("Options").replaceChildren();ui("Form").hidden=ui("Pass").hidden=true;
        ui("Feedback").replaceChildren(node("b",ok?"正解":"不正解"),node("h3",e.english),node("div",e.meanings.join("、")));
        if(!ok)ui("Feedback").append(node("small","あなたの解答　"+response));
        if(sentence)ui("Feedback").append(node("p",prompt));
        ui("Next").hidden=ui("Detail").hidden=false;
        ui("Next").focus();
    }
    ui("Pass").onclick=()=>answer(false,"わからない");
    ui("Form").onsubmit=ev=>{
        ev.preventDefault();
        const input=ui("Text").value.trim();
        if(input)answer(normalizeTypingAnswer(input)===getTypingTarget(item()),input);
    };
    function next(){
        if(++index<list.length)return render();
        Continuity.clear();screen("Done");
        ui("Result").textContent=stream?list.length+"語の再生リストが終了しました":(list.length-wrong.length)+" / "+list.length+" 問正解";
        ui("Retry").hidden=!wrong.length;
    }
    ui("Next").onclick=next;
    ui("Prev").onclick=()=>{if(index){index--;render();}};
    ui("Detail").onclick=()=>{pause();showWord(item());};
    ui("Retry").onclick=()=>start(wrong);
    window.addEventListener("pagehide",stop);
})();
