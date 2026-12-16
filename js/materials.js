"use strict";

// Browser and maintenance tools use the same parser. Each record occupies one line.
const Materials = (() => {
    function row(line) {
        const fields = [];
        let value = "", quoted = false, closed = false;
        for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (quoted) {
                if (c !== '"') value += c;
                else if (line[i+1] === '"') { value += '"'; i++; }
                else { quoted = false; closed = true; }
            } else if (c === ',') {
                fields.push(value.trim());
                value = "";
                closed = false;
            } else if (c === '"' && !value.trim() && !closed) {
                quoted = true;
            } else if (c === '"' || (closed && c.trim())) {
                throw Error("引用符の位置が不正です");
            } else value += c;
        }
        if (quoted) throw Error("引用符が閉じていません");
        fields.push(value.trim());
        return fields;
    }

    function parse(file, text) {
        const grammar = file.startsWith("grammar_");
        const notices = file === "announcements.csv";
        const grit = file === "grit2500.csv";
        const seen = new Set(), questions = new Set(), entries = [];
        text.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((line, index) => {
            if (!line.trim() || (!index && (notices || grit))) return;
            try {
                const cells = row(line);
                if (notices) {
                    if (cells.length !== 2 || cells.some(x => !x)) throw Error("お知らせは日付と内容の2列です");
                    entries.push({ date: cells[0], content: cells[1] });
                    return;
                }
                const number = Number(cells[0]), sourceFile = file;
                if (!/^[1-9]\d*$/.test(cells[0]) || seen.has(number)) throw Error("番号が不正または重複しています");
                seen.add(number);
                if (!grammar) {
                    const english = cells[1], meanings = cells.slice(2).filter(Boolean);
                    if (grit && !meanings.length) return;
                    if (!english || !meanings.length) throw Error("見出し語または訳が空です");
                    entries.push({number, sourceFile, english, meanings});
                    return;
                }
                const question = cells[1], correct = cells[2];
                const [source, difficulty, explanation] = cells.slice(6);
                const choices = cells.slice(2,6);
                if (cells.length !== 9 || cells.some(x => !x) || !/^[123]$/.test(difficulty))
                    throw Error("文法は空欄なしの9列、難易度は1〜3です");
                if (!question.includes("( )") || new Set(choices).size !== 4)
                    throw Error("空所または選択肢を確認してください");
                const key = question.toLowerCase().replace(/[’']/g,"").replace(/\s/g,"");
                if (questions.has(key)) throw Error("設問が重複しています");
                questions.add(key);
                entries.push({number,sourceFile,question,correct,choices,source,difficulty,explanation});
            } catch (error) {
                throw Error(file + " " + (index+1) + "行目 " + error.message);
            }
        });
        if (!entries.length) throw Error(file + " にデータがありません");
        return entries;
    }
    return {parse};
})();
if (typeof module !== "undefined") module.exports = Materials;
