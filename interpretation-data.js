/**
 * @fileoverview 英文解釈ゲームの問題データ
 * 問題を追加・編集する際はこのファイルを編集してください。
 *
 * データ構造:
 *   sentenceWords : 英文を単語ごとに分割した配列
 *   punctuation   : 文末記号（"." など）
 *   questions     : 設問の配列
 *     prompt          : 設問文
 *     correctIndexes  : 正解の単語インデックス配列（単一正解の場合）
 *     correctOptions  : 複数の正解パターンがある場合の配列 { id, indexes }
 *     rememberKey     : 複数Mを順番に選ばせる際の記憶キー
 *   clearResult   : 全問正解後に表示する解析結果
 *     tokens      : 表示トークンの配列 { text, label, wrap }
 *     translation : 和訳
 */

"use strict";

window.INTERPRETATION_QUESTION_SETS = {
    stage1Pattern1: {
        sentenceWords: ["I", "go", "to", "school"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [1] },
            { prompt: "主語はどれか？", correctIndexes: [0] },
            { prompt: "Mを選ぶ", correctIndexes: [2, 3] }
        ],
        clearResult: {
            tokens: [
                { text: "I", label: "s" },
                { text: "go", label: "v" },
                { text: "to school", label: "m", wrap: true }
            ],
            translation: "私は学校に通っている。"
        }
    },
    stage1Pattern2: {
        sentenceWords: ["She", "is", "kind"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [1] },
            { prompt: "主語はどれか？", correctIndexes: [0] },
            { prompt: "補語はどれか？", correctIndexes: [2] }
        ],
        clearResult: {
            tokens: [
                { text: "She", label: "s" },
                { text: "is", label: "v" },
                { text: "kind", label: "c" }
            ],
            translation: "彼女は優しい"
        }
    },
    stage1Pattern3: {
        sentenceWords: ["I", "ate", "ramen", "yesterday"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [1] },
            { prompt: "主語はどれか？", correctIndexes: [0] },
            { prompt: "目的語はどれか？", correctIndexes: [2] },
            { prompt: "Mを選ぶ", correctIndexes: [3] }
        ],
        clearResult: {
            tokens: [
                { text: "I", label: "s" },
                { text: "ate", label: "v" },
                { text: "ramen", label: "o" },
                { text: "yesterday", label: "m" }
            ],
            translation: "私は昨日ラーメンを食べた"
        }
    },
    stage1Pattern4: {
        sentenceWords: ["I", "gave", "her", "a", "flower"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [1] },
            { prompt: "主語はどれか？", correctIndexes: [0] },
            { prompt: "目的語1はどれか？", correctIndexes: [2] },
            { prompt: "目的語2はどれか？", correctIndexes: [3, 4] }
        ],
        clearResult: {
            tokens: [
                { text: "I", label: "s" },
                { text: "gave", label: "v" },
                { text: "her", label: "o1" },
                { text: "a flower", label: "o2" }
            ],
            translation: "私は彼女に花をあげた"
        }
    },
    stage1Pattern5: {
        sentenceWords: ["This", "story", "made", "me", "sad"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [2] },
            { prompt: "主語はどれか？", correctIndexes: [0, 1] },
            { prompt: "目的語はどれか？", correctIndexes: [3] },
            { prompt: "補語はどれか？", correctIndexes: [4] }
        ],
        clearResult: {
            tokens: [
                { text: "This story", label: "s" },
                { text: "made", label: "v" },
                { text: "me", label: "o" },
                { text: "sad", label: "c" }
            ],
            translation: "この物語は私を悲しくさせた。"
        }
    },
    stage2Pattern1: {
        sentenceWords: ["The", "young", "office", "worker", "walked", "quickly", "to", "the", "train", "station"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [4] },
            { prompt: "主語はどれか？", correctIndexes: [0, 1, 2, 3] },
            {
                prompt: "Mを選ぶ",
                rememberKey: "stage2Pattern1M",
                correctOptions: [
                    { id: "quickly", indexes: [5] },
                    { id: "toTheTrainStation", indexes: [6, 7, 8, 9] }
                ]
            },
            {
                prompt: "Mを選ぶ",
                rememberKey: "stage2Pattern1M",
                correctOptions: [
                    { id: "quickly", indexes: [5] },
                    { id: "toTheTrainStation", indexes: [6, 7, 8, 9] }
                ]
            }
        ],
        clearResult: {
            tokens: [
                { text: "The young office worker", label: "s" },
                { text: "walked", label: "v" },
                { text: "quickly", label: "m", wrap: true },
                { text: "to the train station", label: "m", wrap: true }
            ],
            translation: "その若い会社員はすばやくその駅へ歩いていった。"
        }
    },
    stage2Pattern2: {
        sentenceWords: ["The", "fresh", "coffee", "in", "the", "kitchen", "smelled", "wonderful", "this", "rainy", "morning"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [6] },
            {
                prompt: "主語はどれか？",
                correctOptions: [
                    { id: "shortSubject", indexes: [0, 1, 2] },
                    { id: "fullSubject", indexes: [0, 1, 2, 3, 4, 5] }
                ]
            },
            { prompt: "補語はどれか？", correctIndexes: [7] },
            { prompt: "Mを選ぶ", correctIndexes: [8, 9, 10] }
        ],
        clearResult: {
            tokens: [
                { text: "The fresh coffee in the kitchen", label: "s" },
                { text: "smelled", label: "v" },
                { text: "wonderful", label: "c" },
                { text: "this rainy morning", label: "m", wrap: true }
            ],
            translation: "キッチンの淹れたてのコーヒーは、この雨の朝、素晴らしい香りがした。"
        }
    },
    stage2Pattern3: {
        sentenceWords: ["My", "neighbor", "carefully", "planted", "some", "colorful", "flowers", "in", "the", "small", "garden"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [3] },
            { prompt: "主語はどれか？", correctIndexes: [0, 1] },
            { prompt: "目的語はどれか？", correctIndexes: [4, 5, 6] },
            {
                prompt: "Mを選ぶ",
                rememberKey: "stage2Pattern3M",
                correctOptions: [
                    { id: "carefully", indexes: [2] },
                    { id: "inTheSmallGarden", indexes: [7, 8, 9, 10] }
                ]
            },
            {
                prompt: "Mを選ぶ",
                rememberKey: "stage2Pattern3M",
                correctOptions: [
                    { id: "carefully", indexes: [2] },
                    { id: "inTheSmallGarden", indexes: [7, 8, 9, 10] }
                ]
            }
        ],
        clearResult: {
            tokens: [
                { text: "My neighbor", label: "s" },
                { text: "carefully", label: "m" },
                { text: "planted", label: "v" },
                { text: "some colorful flowers", label: "o" },
                { text: "in the small garden", label: "m", wrap: true }
            ],
            translation: "私の隣人は、小さな庭に色鮮やかな花を丁寧に植えた。"
        }
    },
    stage2Pattern4: {
        sentenceWords: ["My", "older", "brother", "bought", "me", "a", "delicious", "chocolate", "cake", "yesterday"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [3] },
            { prompt: "主語はどれか？", correctIndexes: [0, 1, 2] },
            { prompt: "目的語1はどれか？", correctIndexes: [4] },
            { prompt: "目的語2はどれか？", correctIndexes: [5, 6, 7, 8] },
            { prompt: "Mを選ぶ", correctIndexes: [9] }
        ],
        clearResult: {
            tokens: [
                { text: "My older brother", label: "s" },
                { text: "bought", label: "v" },
                { text: "me", label: "o1" },
                { text: "a delicious chocolate cake", label: "o2" },
                { text: "yesterday", label: "m" }
            ],
            translation: "私の兄が、昨日私に美味しいチョコケーキを買ってくれた。"
        }
    },
    stage2Pattern5: {
        sentenceWords: ["He", "made", "his", "mistake", "in", "the", "report", "secret"],
        punctuation: ".",
        questions: [
            { prompt: "動詞はどれか？", correctIndexes: [1] },
            { prompt: "主語はどれか？", correctIndexes: [0] },
            { prompt: "目的語はどれか？", correctIndexes: [2, 3] },
            { prompt: "Mを選ぶ", correctIndexes: [4, 5, 6] },
            { prompt: "補語はどれか？", correctIndexes: [7] }
        ],
        clearResult: {
            tokens: [
                { text: "He", label: "s" },
                { text: "made", label: "v" },
                { text: "his mistake", label: "o" },
                { text: "in the report", label: "m", wrap: true },
                { text: "secret", label: "c" }
            ],
            translation: "彼は報告書の中のミスを隠した。"
        }
    }
};
