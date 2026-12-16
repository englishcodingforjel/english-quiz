"use strict";

/**
 * CSVなどのテキストファイルを読み込む
 * file://で開いている場合は、csv-data.jsに同梱したデータを使う
 * @param {string} fileName - 読み込むファイル名
 * @param {boolean} forceRefresh - キャッシュを無視して読み込むか
 * @param {AbortSignal|null} signal - タイムアウト用のAbortSignal
 * @returns {Promise<string>} ファイル本文
 */
async function loadTextFile(fileName, forceRefresh = false, signal = null) {
    if (window.location.protocol === "file:" && window.CSV_TEXTS && window.CSV_TEXTS[fileName]) {
        return window.CSV_TEXTS[fileName];
    }

    const url = forceRefresh ? `${fileName}?v=${Date.now()}` : fileName;
    const options = { cache: "no-store" };
    if (signal) options.signal = signal;
    const res = await fetch(url, options);
    if (!res.ok) {
        throw new Error(`${fileName} を読み込めませんでした。`);
    }
    return res.text();
}

async function loadCsv(fileName, forceRefresh = false, signal = null) {
    if (!forceRefresh && csvCache[fileName]) return csvCache[fileName];
    const text = await loadTextFile(fileName, forceRefresh, signal);
    const entries = Materials.parse(fileName, text);
    csvCache[fileName] = entries;
    return entries;
}

async function loadAnnouncements() {
    try {
        return Materials.parse("announcements.csv", await loadTextFile("announcements.csv"));
    } catch (error) {
        console.error(error);
        return null;
    }
}
function getVocabFileNames() {
    const fileSelect = document.getElementById("difficultySelect");
    if (!fileSelect) return [];
    
    return Array.from(fileSelect.options)
        .map(option => option.value)
        .filter(value => value && value.endsWith(".csv"));
}

async function loadVocabEntriesForQuiz(fileName, shouldLoadAllFiles) {
    if (!shouldLoadAllFiles) {
        return loadCsv(fileName);
    }
    
    const lists = await Promise.all(getVocabFileNames().map(async name => {
        try {
            return await loadCsv(name);
        } catch (e) {
            console.error(`${name} の読み込みに失敗しました:`, e);
            return [];
        }
    }));
    
    return lists.flat();
}
