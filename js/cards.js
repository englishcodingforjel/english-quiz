"use strict";
function wordNotes(root,entry) {
    const d=window.WORD_NOTES[entry.english]||{};
    const button=(label,text)=>{
        const b=node("button",label);
        b.className="plain";
        b.onclick=()=>speak(text,true);
        return b;
    };
    root.className="wordNotes";
    root.replaceChildren();
    const heading=node("div","");
    heading.className="spread";
    heading.append(node("h2",entry.english),button("発音",entry.english));
    root.append(heading);
    if(d.ipa||d.sounds){
        const line=node("div","");
        line.className="pronounce";
        line.append(node("small",d.ipa?"米 ":"構成語 "));
        const forms=d.ipa?[d.ipa,...(d.variants||[])]:d.sounds.map(([term,ipa])=>term+" /"+ipa+"/");
        forms.forEach((form,i)=>{
            if(i)line.append("　");
            if(d.ipa)line.append("/");
            for(const piece of form.split(/(ˈ[^ɑæʌɔaɛɝeɪioʊuəɚ]*[ɑæʌɔaɛɝeɪioʊuəɚ][ːɪʊ]?)/u)){
                if(piece.startsWith("ˈ"))line.append(node("b",piece));
                else line.append(piece);
            }
            if(d.ipa)line.append("/");
        });
        root.append(line);
    }
    root.append(node("div",entry.meanings.join("、")));
    if(d.en) {
        const title=node("div","");
        title.className="spread";
        title.append(node("h4","例文"),button("例文を聞く",d.en));
        const sentence=node("p","");
        sentence.lang="en";
        const pat=d.pat||entry.english;
        const pattern=pat.toLowerCase().match(/[a-z0-9]+/g)?.join("[^a-z0-9]+");
        const match=pattern && d.en.match(new RegExp("\\b"+pattern+"\\b","i"));
        const at=match ? match.index : -1;
        if(at>=0) sentence.append(d.en.slice(0,at),node("mark",d.en.slice(at,at+match[0].length)),d.en.slice(at+match[0].length));
        else sentence.textContent=d.en;
        root.append(title,sentence);
        if(d.ja)root.append(node("div",d.ja));
        if(d.translated)root.append(node("small","参考訳（機械翻訳）"));
    }
    if(d.usage||d.chunk) root.append(node("h4",d.usage?"語法・使い方":"例文中の表現"),node("div",d.usage||d.chunk));
    if(d.family?.length) {
        root.append(node("h4","派生語・関連語"));
        for(const [word,pos,meaning] of d.family) {
            const line=node("div","");
            line.className="family";
            const b=button(word,word);
            b.title="発音を聞く";
            line.append(b,node("small",({a:"形",v:"動",n:"名",r:"副"})[pos]||pos),node("span",meaning));
            root.append(line);
        }
    }
    const id=getWordId(entry), stat=Study.stats[id];
    if(stat) root.append(node("small","学習 "+stat.attempts+"回　クイズ連続正解 "+(stat.testStreak||0)+"回"));
    const credits=node("details","");
    credits.append(node("summary","発音記号の見方・出典"));
    credits.append(node("small","ˈ の直後の音節を最も強く、ˌ の後をやや強く発音します。米語の発音の目安です。複数の読み方がある語では品詞や意味で発音が異なる場合があります。"));
    if(d.credit)credits.append(node("small","Tatoeba "+d.credit+" · CC BY 2.0 FR"+(d.translated?" · FuguMT":" · ManyThings.org")));
    const link=node("a","出典とライセンス");
    link.href="sources.txt";link.target="_blank";link.rel="noopener";
    credits.append(link);
    if(d.credit)credits.append(node("small","例文・語法は自動選定を含みます。見出し語の別の意味が使われることもあります。"));
    root.append(credits);
}
function showWord(entry) {
    const root=el("quizNotes");
    root.textContent="読み込み中…";
    ensureNotes().then(()=>wordNotes(root,entry)).catch(error=>root.textContent=error.message);
    el("wordDialog").showModal();
    el("wordDialog").scrollTop=0;
}
async function showWordById(id) {
    const [file,no]=id.split(":");
    try {
        const entry=(await loadCsv(file)).find(e=>e.number===Number(no));
        if(!entry) throw Error("該当する単語がありません。");
        showWord(entry);
    } catch(err){alert(err.message);}
}
el("quizDetail").onclick=()=>showWord(quizEntries[currentIndex]);
el("closeWord").onclick=()=>el("wordDialog").close();
el("wordDialog").onclose=()=>{clearTimeout(speechTimer);window.speechSynthesis?.cancel();};

(()=>{
    const book=el("deckBook"),from=el("deckFrom"),to=el("deckTo"),direction=el("deckDirection");
    const weak=el("deckWeak"),random=el("deckShuffle");
    let rated=new Set(),deck=[],again=[],index=0,flipped=false,mode,rows=[],started;
    const favorites=readStoredObject("favorites");
    const only=el("deckFavOnly"),voice=el("deckVoice"),mask=el("deckMask"),delay=el("deckDelay"),block=el("deckBlock");
    let timer,paused=false,covered=false;
    function schedule(){
        clearTimeout(timer);
        el("deckPause").hidden=!+delay.value;
        el("deckPause").textContent=paused?"再開":"一時停止";
        if(!+delay.value||paused||document.hidden||el("wordDialog").open||el("deckPlay").hidden)return;
        timer=setTimeout(()=>{
            if(covered)uncover();
            else if(flipped)grade();
            else flip();
        },Number(delay.value)*1000);
    }
    function sheet(on){
        covered=on;
        for(const id of ["cardMeaning","cardPrompt"]){
            const n=el(id);
            const hide=on&&id===(mode==="enToJa"?"cardMeaning":"cardPrompt");
            n.classList.toggle("covered",hide);
            if(hide)n.setAttribute("aria-label","タップで日本語を表示");
            else n.removeAttribute("aria-label");
        }
        el("deckSheet").setAttribute("aria-pressed",String(mask.checked));
        el("deckQuestion").querySelector("small").textContent=covered&&!flipped?"タップで日本語を表示":"タップして答えを見る";
        el("cardAdvance").textContent=covered&&flipped?"タップで日本語を表示":index===deck.length-1?"タップで終了":"タップで次へ";
    }
    function uncover(){sheet(false);schedule();}
    function star(){
        const on=!!favorites[getWordId(current())];
        el("deckStar").textContent=on?"★ 登録済み":"☆ お気に入り";
        el("deckStar").setAttribute("aria-pressed",String(on));
    }
    el("deckStar").onclick=()=>{
        const id=getWordId(current());
        if(favorites[id])delete favorites[id];else favorites[id]=true;
        previewStorage.setItem("favorites",JSON.stringify(favorites));star();schedule();
    };
    el("deckSheet").onclick=()=>{
        mask.checked=!mask.checked;save();
        sheet(mask.checked&&flipped===(mode==="enToJa"));schedule();
    };
    el("deckPause").onclick=()=>{paused=!paused;schedule();};
    document.addEventListener("visibilitychange",()=>{
        if(!el("deckPlay").hidden){if(document.hidden)paused=true;schedule();}
    });
    const current=()=>deck[index];
    const saved=()=>readStoredObject("deck");
    for(const option of el("difficultySelect").options) {
        if(option.value && !option.value.startsWith("grit")) book.add(option.cloneNode(true));
    }
    function screen(name) {
        const movingBetweenCards=name==="deckPlay" && !el("deckPlay").hidden;
        resetPaper();clearTimeout(timer);clearTimeout(speechTimer);
        for(const id of ["deckSetup","deckPlay","deckDone"])el(id).hidden=id!==name;
        window.speechSynthesis?.cancel();
        if(!movingBetweenCards)window.scrollTo(0,0);
    }
    function select() {
        const first=Number(from.value),last=Number(to.value);
        return rows.filter(e=>e.number>=first && e.number<=last && (!only.checked||favorites[getWordId(e)]) && (!weak.checked || Study.weak.has(getWordId(e))));
    }
    function count() {
        block.value=[...block.options].find(o=>o.value===from.value+"-"+to.value)?.value||"";
        const active=[only.checked?"お気に入りのみ":"",voice.checked?"自動発音":"",mask.checked?"赤シート":"",+delay.value?"自動 "+delay.value+"秒":""].filter(Boolean);
        el("deckExtras").querySelector("summary").textContent=active.length?"設定　"+active.join("・"):"お気に入り・自動めくり・発音・赤シート";
        const n=select().length;
        const valid=from.checkValidity()&&to.checkValidity()&&from.value&&to.value&&+from.value<=+to.value;
        el("deckInfo").textContent=!valid?"1〜"+rows.length+"の範囲で指定してください":n?n+"枚":"対象の単語がありません";
        el("deckStart").disabled=!valid||!n;
    }
    async function load(settings={}) {
        const file=book.value;
        el("deckStart").disabled=true;
        try {
            const entries=await loadCsv(file);
            if(file!==book.value)return;
            rows=entries;
            block.replaceChildren(new Option("100語ごとに選択",""));
            for(let i=1;i<=rows.length;i+=100){
                const end=Math.min(i+99,rows.length);
                block.add(new Option(i+"〜"+end+" 番",i+"-"+end));
            }
            from.max=to.max=rows.length;
            from.value=settings.first||1;
            to.value=settings.last||Math.min(20,rows.length);
            count();
        } catch(e) {el("deckInfo").textContent=e.message;}
    }
    async function setup() {
        screen("deckSetup");
        const s=saved();
        el("deckResume").hidden=!s.ids?.length;
        if(s.ids?.length)el("deckResume").textContent="続きから（"+(s.index+1)+" / "+s.ids.length+"）";
        const preferred=s.file||el("difficultySelect").value;
        if([...book.options].some(o=>o.value===preferred))book.value=preferred;
        direction.value=s.mode||"enToJa";random.checked=!!s.random;weak.checked=!!s.weak;
        only.checked=!!s.only;voice.checked=!!s.voice;mask.checked=!!s.mask;delay.value=s.delay||"0";
        paused=false;
        await load(s);
    }
    function save() {
        Continuity.save("cards","暗記カード",index,deck.length);
        previewStorage.setItem("deck",JSON.stringify({file:book.value,mode,random:random.checked,weak:weak.checked,
            only:only.checked,voice:voice.checked,mask:mask.checked,delay:delay.value,
            first:+from.value,last:+to.value,ids:deck.map(e=>e.number),index,rated:[...rated],again:again.map(e=>e.number)}));
    }
    function render() {
        screen("deckPlay");
        flipped=false;
        const e=current();
        el("deckProgress").textContent=(index+1)+" / "+deck.length;
        el("deckBar").max=deck.length;
        el("deckBar").value=index+1;
        el("deckLabel").textContent=book.selectedOptions[0].textContent.split("(")[0]+"　#"+e.number;
        el("cardSound").hidden=mode==="jaToEn";
        el("cardPrompt").textContent=mode==="enToJa"?e.english:formatMeaning(e);
        el("cardMeaning").textContent=mode==="enToJa"?e.meanings.join("、"):e.english;
        el("cardAdvance").textContent=index===deck.length-1?"タップで終了":"タップで次へ";
        el("deckPrevious").textContent=index?"‹ 前のカードに戻る":"‹ 戻る";
        el("deckFront").classList.remove("revealed");
        el("deckQuestion").setAttribute("aria-hidden","false");
        el("deckAnswer").setAttribute("aria-hidden","true");
        el("cardDetail").hidden=true;
        el("deckBack").hidden=true;
        el("deckFront").focus({preventScroll:true});
        star();el("deckBadge").hidden=!Study.weak.has(getWordId(e));
        sheet(mask.checked&&mode==="jaToEn");
        if(voice.checked&&mode==="enToJa")speak(e.english,true);
        Study.begin();schedule();
    }
    function start(entries) {
        if(!entries.length)return;
        paused=false;
        deck=entries;rated.clear();again=[];index=0;mode=direction.value;
        save();render();
    }
    function flip() {
        if(flipped)return;
        flipped=true;
        started=performance.now();
        el("deckQuestion").setAttribute("aria-hidden","true");
        el("deckAnswer").setAttribute("aria-hidden","false");
        el("deckFront").classList.add("revealed");
        el("cardSound").hidden=false;
        el("cardDetail").hidden=false;
        el("deckBack").hidden=rated.has(index);
        sheet(mask.checked&&mode==="enToJa");
        if(voice.checked&&mode==="jaToEn")speak(current().english,true);
        schedule();
    }
    // Browsing and revisiting cards never changes the self-assessment.
    function grade(ok) {
        if((!flipped&&typeof ok==="boolean")||frame||el("wordDialog").open)return;
        flipped=false;
        const e=current();
        if(typeof ok==="boolean" && !rated.has(index)){
            Study.record(mode,getWordId(e),ok,el("cardPrompt").textContent,
                mode==="enToJa"?formatMeaning(e):e.english,ok?"覚えた":"苦手単語へ",{flash:true,weakReview:true});
            rated.add(index);
            if(!ok)again.push(e);
        }
        if(++index<deck.length){save();render();return;}
        screen("deckDone");
        el("deckResult").textContent="覚えた "+(rated.size-again.length)+"枚　／　苦手単語 "+again.length+"枚　／　未評価 "+(index-rated.size)+"枚";
        el("deckRetry").hidden=!again.length;
        deck=[];index=0;save();
    }
    el("openCards").onclick=()=>{showView("cards");setup();};
    book.onchange=()=>load();
    block.onchange=()=>{
        if(block.value)[from.value,to.value]=block.value.split("-");
        count();
    };
    from.oninput=to.oninput=weak.onchange=el("deckExtras").onchange=count;
    el("deckExit").onclick=()=>showView("vocabStudySelection");
    el("deckStop").onclick=el("deckReset").onclick=setup;
    el("deckHome").onclick=returnHome;
    el("deckStart").onclick=()=>{
        const cards=select();
        if(saved().ids?.length&&!confirm("保存中の続きに代えて、新しい範囲を始めますか？"))return;
        start(random.checked?shuffleArray(cards):cards);
    };
    el("deckResume").onclick=async()=>{
        await setup();
        const s=saved(),map=new Map(rows.map(r=>[r.number,r]));
        rated=new Set(s.rated??Array.from({length:s.index},(_,i)=>i));
        deck=s.ids.map(n=>map.get(n));again=s.again.map(n=>map.get(n));index=s.index;mode=s.mode;
        if(!deck.every(Boolean)||!again.every(Boolean)||!current())return alert("教材が変更されています。範囲を選び直してください。");
        save();render();
    };
    el("cardSound").onclick=()=>speak(current().english,true);
    el("deckPrevious").onclick=()=>{
        if(!index)return setup();
        index--;save();render();
    };
    el("cardDetail").onclick=()=>{if(frame)return;clearTimeout(timer);showWord(current());};
    el("wordDialog").addEventListener("close",()=>{if(!el("deckPlay").hidden)schedule();});
    const CARD_SWIPE_ENABLED=false; // true で紙めくりとスワイプ案内を復元
    document.querySelector("#deckPlay .swipeNote").hidden=!CARD_SWIPE_ENABLED;
    const face=el("deckFront");
    const paper=node("span",""),preview=node("span",""),curl=node("span",""),shade=node("span","");
    const title=node("strong",""),caption=node("small","");
    paper.className="paperTurn";paper.setAttribute("aria-hidden","true");
    preview.className="deckFace paperPreview";curl.className="paperCurl";shade.className="paperShade";
    preview.append(title,caption);paper.append(preview,shade,curl);face.append(paper);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let touch=null,frame=0,directionSign=0,amount=0,tilt=0,swiped=false;
    function resetPaper(){
        cancelAnimationFrame(frame);frame=0;touch=null;directionSign=0;amount=0;
        paper.hidden=true;
    }
    resetPaper();
    // Work from the lifted edge. The folded part doubles back across the crease.
    function draw(p){
        amount=p;
        if(reduced.matches||!p){paper.hidden=true;return;}
        paper.hidden=false;
        const right=directionSign>0;
        const angle=tilt*Math.sin(Math.PI*p);
        const x=right?p:1-p,top=(x-angle)*100,bottom=(x+angle)*100;
        const edge=right?0:100;
        preview.style.clipPath="polygon("+edge+"% 0,"+top+"% 0,"+bottom+"% 100%,"+edge+"% 100%)";
        const shift="translateX("+x*100+"%) skewX("+Math.atan(2*angle*touch.width/touch.height)+"rad)";
        curl.style.transform=shift+" scaleX("+(right?1:-1)*p+")";
        shade.style.transform=shift+" scaleX("+(right?-1:1)+")";
        shade.style.opacity=Math.min(1,p*12,(1-p)*8);
    }
    function drag(dx){
        const sign=Math.sign(dx);
        if(!sign||(sign>0&&!index)){draw(0);return;}
        if(directionSign!==sign){
            directionSign=sign;
            const next=deck[index-sign];
            title.textContent=next?(mode==="enToJa"?next.english:formatMeaning(next)):"学習完了";
            title.classList.toggle("covered",!!next&&mode==="jaToEn"&&mask.checked);
            caption.textContent=next?(mask.checked&&mode==="jaToEn"?"タップで日本語を表示":"タップして答えを見る"):"結果へ";
        }
        draw(Math.min(.96,Math.abs(dx)/touch.width*.72));
    }
    function settle(commit){
        const from=amount,to=commit?1:0,dir=directionSign,start=performance.now();
        const duration=reduced.matches||!from?0:commit?310:185;
        function animate(now){
            const t=duration?Math.min(1,Math.max(0,(now-start)/duration)):1;
            if(t<1){
                draw(from+(to-from)*(1-(1-t)**3));
                frame=requestAnimationFrame(animate);return;
            }
            resetPaper();
            if(!commit){schedule();return;}
            if(dir>0){index--;save();render();}
            else grade();
        }
        animate(start);
    }
    face.onpointerdown=ev=>{
        if(!ev.isPrimary||ev.button!==0||frame)return;
        const rect=face.getBoundingClientRect();
        swiped=false;
        touch={id:ev.pointerId,x:ev.clientX,y:ev.clientY,width:rect.width,height:rect.height};
        tilt=(ev.clientY-rect.top<rect.height/2?-1:1)*.055;
        face.setPointerCapture(ev.pointerId);clearTimeout(timer);
    };
    face.onpointermove=ev=>{
        if(!CARD_SWIPE_ENABLED||!touch||frame||touch.id!==ev.pointerId)return;
        const dx=ev.clientX-touch.x,dy=ev.clientY-touch.y;
        if(!swiped&&(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.2))return;
        swiped=true;drag(dx);
    };
    face.onpointercancel=face.onlostpointercapture=ev=>{
        if(touch&&!frame&&touch.id===ev.pointerId)settle(false);
    };
    face.onpointerup=ev=>{
        if(!touch||frame||touch.id!==ev.pointerId)return;
        const dx=ev.clientX-touch.x,dy=ev.clientY-touch.y;
        if(Math.hypot(dx,dy)>=8)swiped=true;
        // Keep drag detection so that a swipe never counts as a tap.
        if(!CARD_SWIPE_ENABLED){resetPaper();schedule();return;}
        if(swiped)drag(dx);
        settle(Math.abs(dx)>=48&&Math.abs(dx)>=Math.abs(dy)*1.4&&(dx<0||index>0));
    };
    face.onclick=ev=>{
        if(frame||(swiped&&ev.detail))return;
        if(flipped&&performance.now()-started<240)return;
        if(covered)return uncover();
        if(!flipped)flip();
        else if(performance.now()-started>240)grade();
    };
    el("known").onclick=()=>grade(true);
    el("again").onclick=()=>grade(false);
    el("deckRetry").onclick=()=>start(again.slice());
    document.addEventListener("keydown",ev=>{
        if(el("wordDialog").open||views.cards.classList.contains("hidden")||el("deckPlay").hidden||ev.repeat||ev.altKey||ev.ctrlKey)return;
        if(ev.key===" "&&ev.target===el("deckFront")){ev.preventDefault();el("deckFront").click();}
        else if(flipped && ["ArrowLeft","ArrowRight"].includes(ev.key) && performance.now()-started>150){
            ev.preventDefault();grade(ev.key==="ArrowRight");
        }
    });
})();
