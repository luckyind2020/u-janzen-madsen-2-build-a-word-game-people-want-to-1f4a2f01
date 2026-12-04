// Word Rush — Clue Blitz
// Entrypoint for the make.fun "Build a Word Game People Want to Play" bounty.
// Reads words.json next to this file, builds a fully self-contained playable
// HTML word game (no network, no build step), and writes it to
// MAKEFUN_OUTPUT_DIR (or ./output next to this file) as index.html.
// Run: node main.ts — then open index.html in any browser and play.

import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

type WordEntry = { w: string; c: string; k: string };

const WORDS_URL = new URL('./words.json', import.meta.url);
const rawWords: unknown = JSON.parse(readFileSync(fileURLToPath(WORDS_URL), 'utf8'));

if (!Array.isArray(rawWords) || rawWords.length < 30) {
  throw new Error('words.json must hold an array of at least 30 word entries');
}
const WORDS: WordEntry[] = rawWords as WordEntry[];
const seenWords = new Set<string>();
for (const entry of WORDS) {
  if (typeof entry.w !== 'string' || !/^[a-z]{4,6}$/.test(entry.w)) {
    throw new Error('bad word in words.json: ' + JSON.stringify(entry));
  }
  if (typeof entry.c !== 'string' || entry.c.length < 5) {
    throw new Error('bad clue in words.json: ' + JSON.stringify(entry));
  }
  if (typeof entry.k !== 'string' || entry.k.length < 2) {
    throw new Error('bad category in words.json: ' + JSON.stringify(entry));
  }
  if (seenWords.has(entry.w)) {
    throw new Error('duplicate word in words.json: ' + entry.w);
  }
  seenWords.add(entry.w);
}

const PAGE = '<!DOCTYPE html>\n' +
'<html lang="en">\n' +
'<head>\n' +
'<meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
'<title>Word Rush — Clue Blitz</title>\n' +
'<style>\n' +
'* { box-sizing: border-box; margin: 0; padding: 0; }\n' +
'body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; background: #0f1226; color: #f4f4f5; min-height: 100vh; display: flex; flex-direction: column; align-items: center; padding: 18px 12px 40px; }\n' +
'.wrap { width: 100%; max-width: 560px; }\n' +
'h1 { font-size: 34px; letter-spacing: 1px; text-align: center; background: linear-gradient(90deg,#fbbf24,#f472b6,#38bdf8); -webkit-background-clip: text; background-clip: text; color: transparent; }\n' +
'.tag { text-align: center; color: #a1a1aa; margin: 4px 0 18px; font-size: 14px; }\n' +
'.card { background: #181b33; border: 1px solid #2e3260; border-radius: 16px; padding: 18px; box-shadow: 0 10px 30px rgba(0,0,0,.35); }\n' +
'.hidden { display: none !important; }\n' +
'.btn { display: inline-block; background: #f59e0b; color: #1c1005; border: none; border-radius: 999px; padding: 12px 22px; font-size: 16px; font-weight: 700; cursor: pointer; margin: 4px; }\n' +
'.btn:hover { filter: brightness(1.1); }\n' +
'.btn.ghost { background: #262a4d; color: #e4e4e7; }\n' +
'.btn.blue { background: #38bdf8; color: #082f49; }\n' +
'.btn.green { background: #22c55e; color: #052e16; }\n' +
'.center { text-align: center; }\n' +
'.seg { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin: 10px 0; }\n' +
'.seg button { background: #262a4d; color: #d4d4d8; border: 2px solid transparent; border-radius: 10px; padding: 9px 14px; font-size: 14px; cursor: pointer; }\n' +
'.seg button.on { border-color: #f59e0b; color: #fff; background: #3a2f10; }\n' +
'.howto { color: #d4d4d8; font-size: 14px; line-height: 1.65; margin-top: 12px; }\n' +
'.howto b { color: #fbbf24; }\n' +
'.hud { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; margin-bottom: 10px; flex-wrap: wrap; }\n' +
'.hud span b { color: #fbbf24; }\n' +
'.timerbar { height: 8px; background: #262a4d; border-radius: 99px; overflow: hidden; margin-bottom: 12px; }\n' +
'.timerbar i { display: block; height: 100%; background: linear-gradient(90deg,#22c55e,#fbbf24,#ef4444); width: 100%; transition: width .2s linear; }\n' +
'.clue { font-size: 19px; line-height: 1.45; text-align: center; min-height: 54px; }\n' +
'.cat { text-align: center; color: #38bdf8; font-size: 13px; letter-spacing: 2px; text-transform: uppercase; margin: 6px 0 12px; }\n' +
'.hints { text-align: center; color: #fbbf24; font-size: 14px; min-height: 20px; margin-bottom: 8px; }\n' +
'.grid { display: flex; flex-direction: column; gap: 6px; align-items: center; margin: 6px 0 14px; }\n' +
'.row { display: flex; gap: 6px; }\n' +
'.tile { width: 46px; height: 46px; border: 2px solid #3f3f46; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 800; text-transform: uppercase; background: #1e2138; }\n' +
'.tile.filled { border-color: #71717a; }\n' +
'.tile.pop { animation: pop .12s ease; }\n' +
'.tile.green { background: #22c55e; border-color: #22c55e; color: #052e16; }\n' +
'.tile.amber { background: #eab308; border-color: #eab308; color: #422006; }\n' +
'.tile.grey { background: #3f3f46; border-color: #3f3f46; color: #d4d4d8; }\n' +
'.tile.win { animation: bounce .5s ease infinite alternate; }\n' +
'@keyframes pop { 50% { transform: scale(1.12); } }\n' +
'@keyframes bounce { to { transform: translateY(-5px); } }\n' +
'.kbd { display: flex; flex-direction: column; gap: 6px; align-items: center; }\n' +
'.kbd .krow { display: flex; gap: 5px; }\n' +
'.key { min-width: 32px; height: 52px; padding: 0 8px; border: none; border-radius: 6px; background: #52525b; color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; text-transform: uppercase; }\n' +
'.key.wide { min-width: 58px; font-size: 12px; }\n' +
'.key.green { background: #22c55e; color: #052e16; }\n' +
'.key.amber { background: #eab308; color: #422006; }\n' +
'.key.grey { background: #27272a; color: #71717a; }\n' +
'.msg { text-align: center; min-height: 26px; font-size: 16px; font-weight: 700; margin: 10px 0; }\n' +
'.msg.good { color: #4ade80; }\n' +
'.msg.bad { color: #f87171; }\n' +
'.stats { display: flex; justify-content: space-around; text-align: center; margin: 14px 0; }\n' +
'.stats b { display: block; font-size: 26px; color: #fbbf24; }\n' +
'.stats span { font-size: 12px; color: #a1a1aa; text-transform: uppercase; letter-spacing: 1px; }\n' +
'.share { background: #0f1226; border: 1px dashed #3f3f46; border-radius: 10px; padding: 12px; font-size: 18px; line-height: 1.5; text-align: center; white-space: pre-wrap; word-break: break-all; margin: 10px 0; }\n' +
'.footer { text-align: center; color: #71717a; font-size: 12px; margin-top: 18px; }\n' +
'@media (max-width: 480px) { .tile { width: 40px; height: 40px; font-size: 20px; } .key { min-width: 28px; height: 48px; } h1 { font-size: 28px; } }\n' +
'</style>\n' +
'</head>\n' +
'<body>\n' +
'<div class="wrap">\n' +
'<h1>WORD RUSH</h1>\n' +
'<p class="tag">Clue Blitz — guess the word before the clock eats you.</p>\n' +
'<div id="menu" class="card">\n' +
'<div class="center"><b style="font-size:18px">How to play</b></div>\n' +
'<p class="howto">A secret word hides behind a clue. Type a guess — green means the letter is right <b>and</b> in the right spot, amber means the letter is in the word but in the wrong spot, grey means it is not in the word at all. Every wrong guess unlocks a new hint. Solve fast to bank a time bonus, chain solves to build a streak multiplier (x2 at 3, x3 at 5), and do not let the timer hit zero.</p>\n' +
'<div class="center" style="margin-top:14px"><b>Word length</b></div>\n' +
'<div class="seg" id="diffSeg">\n' +
'<button data-diff="4">Easy · 4</button><button data-diff="5" class="on">Medium · 5</button><button data-diff="6">Hard · 6</button><button data-diff="0">Mixed</button>\n' +
'</div>\n' +
'<div class="center"><b>Mode</b></div>\n' +
'<div class="seg" id="modeSeg">\n' +
'<button data-mode="classic" class="on">Classic · 10 rounds</button><button data-mode="blitz">Blitz · 60 seconds</button>\n' +
'</div>\n' +
'<div class="center" style="margin-top:8px"><button class="btn green" id="playBtn">▶ Start playing</button></div>\n' +
'<p class="center" style="margin-top:10px;color:#a1a1aa;font-size:13px" id="bestLine"></p>\n' +
'</div>\n' +
'<div id="game" class="card hidden">\n' +
'<div class="hud"><span>Round <b id="roundNo">1</b></span><span>Score <b id="score">0</b></span><span>Streak <b id="streak">0</b> <span id="flame"></span></span><span>Best <b id="best">0</b></span></div>\n' +
'<div class="timerbar"><i id="timerFill"></i></div>\n' +
'<p class="clue" id="clue"></p>\n' +
'<p class="cat" id="cat"></p>\n' +
'<p class="hints" id="hints"></p>\n' +
'<div class="grid" id="grid"></div>\n' +
'<div class="kbd" id="kbd"></div>\n' +
'<p class="msg" id="msg"></p>\n' +
'<div class="center"><button class="btn ghost" id="revealBtn">Reveal word</button><button class="btn ghost" id="quitBtn">Quit</button></div>\n' +
'</div>\n' +
'<div id="over" class="card hidden">\n' +
'<h2 class="center" id="overTitle" style="font-size:24px">Time up!</h2>\n' +
'<div class="stats"><div><b id="finalScore">0</b><span>Score</span></div><div><b id="finalSolved">0</b><span>Solved</span></div><div><b id="finalStreak">0</b><span>Best streak</span></div><div><b id="finalAcc">0%</b><span>Accuracy</span></div></div>\n' +
'<div class="share" id="shareBox"></div>\n' +
'<div class="center"><button class="btn blue" id="copyBtn">Copy result</button><button class="btn green" id="againBtn">Play again</button><button class="btn ghost" id="menuBtn">Change setup</button></div>\n' +
'<p class="center" style="margin-top:10px;color:#a1a1aa;font-size:13px" id="newBest"></p>\n' +
'</div>\n' +
'<p class="footer">Word Rush — Clue Blitz · 130 words · no sign-up, no ads, just words.</p>\n' +
'</div>\n' +
'<script>\n' +
'var WORDS = __WORDS_JSON__;\n' +
'var $ = function(id) { return document.getElementById(id); };\n' +
'var diff = 5, mode = "classic";\n' +
'var pool = [], used = {}, word = null, guesses = [], current = "", over = false;\n' +
'var score = 0, streak = 0, bestStreak = 0, roundNo = 0, solved = 0, totalGuesses = 0, correctGuesses = 0;\n' +
'var timeLeft = 0, timeMax = 0, timer = null, locked = false;\n' +
'var keyState = {};\n' +
'var lastRoundRows = [];\n' +
'function emojiFor(res) { return res === "green" ? "🟩" : res === "amber" ? "🟨" : "⬛"; }\n' +
'function bestKey() { return "wordrush-best-" + mode + "-" + diff; }\n' +
'function bestScore() { try { return parseInt(localStorage.getItem(bestKey()) || "0", 10) || 0; } catch (e) { return 0; } }\n' +
'function saveBest() { try { if (score > bestScore()) { localStorage.setItem(bestKey(), String(score)); return true; } } catch (e) {} return false; }\n' +
'function shuffle(a) { var i, j, t; for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }\n' +
'function pickWord() {\n' +
'  if (pool.length === 0) { used = {}; pool = shuffle(WORDS.filter(function(w) { return diff === 0 || w.w.length === diff; })); }\n' +
'  var w = pool.pop();\n' +
'  if (used[w.w]) { return pickWord(); }\n' +
'  used[w.w] = true;\n' +
'  return w;\n' +
'}\n' +
'function mult() { if (streak >= 5) return 3; if (streak >= 3) return 2; return 1; }\n' +
'function flame() { return streak >= 5 ? " \\uD83D\\uDD25\\uD83D\\uDD25" : streak >= 3 ? " \\uD83D\\uDD25" : ""; }\n' +
'function renderHud() {\n' +
'  $("roundNo").textContent = String(roundNo);\n' +
'  $("score").textContent = String(score);\n' +
'  $("streak").textContent = String(streak);\n' +
'  $("flame").textContent = flame();\n' +
'  $("best").textContent = String(Math.max(bestScore(), score));\n' +
'}\n' +
'function renderGrid() {\n' +
'  var g = $("grid"), n = word.w.length, r, c, row, tile, ch, cls;\n' +
'  g.innerHTML = "";\n' +
'  for (r = 0; r < 6; r++) {\n' +
'    row = document.createElement("div"); row.className = "row";\n' +
'    for (c = 0; c < n; c++) {\n' +
'      tile = document.createElement("div"); tile.className = "tile";\n' +
'      if (guesses[r]) {\n' +
'        ch = guesses[r][c]; tile.textContent = ch;\n' +
'        cls = grade(guesses[r])[c]; tile.classList.add(cls);\n' +
'        if (r === guesses.length - 1 && cls === "green") tile.classList.add("win");\n' +
'      } else if (r === guesses.length) {\n' +
'        ch = current[c] || ""; tile.textContent = ch;\n' +
'        if (ch) tile.classList.add("filled", "pop");\n' +
'      }\n' +
'      row.appendChild(tile);\n' +
'    }\n' +
'    g.appendChild(row);\n' +
'  }\n' +
'}\n' +
'function grade(guess) {\n' +
'  var target = word.w.split(""), out = [], i;\n' +
'  for (i = 0; i < target.length; i++) out.push("grey");\n' +
'  var left = {};\n' +
'  for (i = 0; i < target.length; i++) {\n' +
'    if (guess[i] === target[i]) { out[i] = "green"; } else { left[target[i]] = (left[target[i]] || 0) + 1; }\n' +
'  }\n' +
'  for (i = 0; i < target.length; i++) {\n' +
'    if (out[i] === "green") continue;\n' +
'    if (left[guess[i]]) { out[i] = "amber"; left[guess[i]]--; }\n' +
'  }\n' +
'  return out;\n' +
'}\n' +
'function renderKbd() {\n' +
'  var rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"], k = $("kbd"), i, j, r, b;\n' +
'  k.innerHTML = "";\n' +
'  for (i = 0; i < rows.length; i++) {\n' +
'    r = document.createElement("div"); r.className = "krow";\n' +
'    if (i === 2) { b = document.createElement("button"); b.className = "key wide"; b.textContent = "Enter"; b.onclick = function() { press("Enter"); }; r.appendChild(b); }\n' +
'    for (j = 0; j < rows[i].length; j++) {\n' +
'      b = document.createElement("button"); b.className = "key " + (keyState[rows[i][j]] || ""); b.textContent = rows[i][j];\n' +
'      (function(ch) { b.onclick = function() { press(ch); }; })(rows[i][j]);\n' +
'      r.appendChild(b);\n' +
'    }\n' +
'    if (i === 2) { b = document.createElement("button"); b.className = "key wide"; b.textContent = "⌫"; b.onclick = function() { press("Backspace"); }; r.appendChild(b); }\n' +
'    k.appendChild(r);\n' +
'  }\n' +
'}\n' +
'function setMsg(text, kind) { var m = $("msg"); m.textContent = text; m.className = "msg " + (kind || ""); }\n' +
'function hintText() {\n' +
'  var n = guesses.length, w = word.w, parts = [];\n' +
'  if (n >= 1) parts.push("Starts with \\u201C" + w[0].toUpperCase() + "\\u201D");\n' +
'  if (n >= 2) parts.push("Ends with \\u201C" + w[w.length - 1].toUpperCase() + "\\u201D");\n' +
'  if (n >= 3) { var v = (w.match(/[aeiou]/g) || []).length; parts.push(v + " vowel" + (v === 1 ? "" : "s")); }\n' +
'  return parts.join(" · ");\n' +
'}\n' +
'function startRound() {\n' +
'  word = pickWord(); guesses = []; current = ""; keyState = {}; lastRoundRows = []; locked = false;\n' +
'  roundNo++;\n' +
'  $("clue").textContent = "\\u201C" + word.c + "\\u201D";\n' +
'  $("cat").textContent = word.k + " · " + word.w.length + " letters";\n' +
'  $("hints").textContent = "";\n' +
'  setMsg("", "");\n' +
'  if (mode === "classic") { timeMax = 90; timeLeft = 90; }\n' +
'  renderGrid(); renderKbd(); renderHud(); updateTimer();\n' +
'}\n' +
'function updateTimer() {\n' +
'  var pct = timeMax > 0 ? Math.max(0, timeLeft / timeMax * 100) : 0;\n' +
'  $("timerFill").style.width = pct + "%";\n' +
'}\n' +
'function tick() {\n' +
'  if (over) return;\n' +
'  timeLeft--;\n' +
'  updateTimer();\n' +
'  if (timeLeft <= 0) { stopTimer(); loseRound("Time is up! The word was " + word.w.toUpperCase() + "."); }\n' +
'}\n' +
'function startTimer() { stopTimer(); timer = setInterval(tick, 1000); }\n' +
'function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }\n' +
'function press(k) {\n' +
'  if (over || locked) return;\n' +
'  if (k === "Backspace") { current = current.slice(0, -1); renderGrid(); return; }\n' +
'  if (k === "Enter") { submitGuess(); return; }\n' +
'  if (/^[a-z]$/.test(k) && current.length < word.w.length) { current += k; renderGrid(); }\n' +
'}\n' +
'function submitGuess() {\n' +
'  if (current.length !== word.w.length) { setMsg("Not enough letters.", "bad"); return; }\n' +
'  var g = current, res = grade(g);\n' +
'  guesses.push(g); totalGuesses++;\n' +
'  lastRoundRows.push(res.map(emojiFor).join("")); \n' +
'  for (var i = 0; i < g.length; i++) {\n' +
'    var prev = keyState[g[i]] || "";\n' +
'    if (res[i] === "green") keyState[g[i]] = "green";\n' +
'    else if (res[i] === "amber" && prev !== "green") keyState[g[i]] = "amber";\n' +
'    else if (prev !== "green" && prev !== "amber") keyState[g[i]] = "grey";\n' +
'  }\n' +
'  current = "";\n' +
'  renderGrid(); renderKbd();\n' +
'  if (g === word.w) { correctGuesses++; winRound(); return; }\n' +
'  score = Math.max(0, score - 5);\n' +
'  renderHud();\n' +
'  if (guesses.length >= 6) { loseRound("Out of guesses! The word was " + word.w.toUpperCase() + "."); return; }\n' +
'  $("hints").textContent = "Hint: " + hintText();\n' +
'  setMsg(pickTaunt(), "bad");\n' +
'}\n' +
'function pickTaunt() {\n' +
'  var t = ["Close! The hint above is new — use it.", "Not that one. A fresh hint just unlocked.", "So close — check the new hint.", "Nope! The hint line just got longer."];\n' +
'  return t[Math.floor(Math.random() * t.length)];\n' +
'}\n' +
'function winRound() {\n' +
'  solved++; streak++; bestStreak = Math.max(bestStreak, streak);\n' +
'  var m = mult();\n' +
'  var base = 100 + 25 * (word.w.length - 4) + Math.max(0, timeLeft);\n' +
'  var gained = base * m;\n' +
'  score += gained;\n' +
'  renderHud();\n' +
'  if (mode === "blitz") { timeLeft = Math.min(timeMax, timeLeft + 5); updateTimer(); }\n' +
'  setMsg("Solved! +" + gained + " points" + (m > 1 ? " (streak x" + m + "!)" : ""), "good");\n' +
'  locked = true;\n' +
'  setTimeout(function() { if (mode === "classic" && roundNo >= 10) { endGame("You finished all 10 rounds!"); } else { startRound(); } }, 1100);\n' +
'}\n' +
'function loseRound(text) {\n' +
'  streak = 0;\n' +
'  renderHud();\n' +
'  setMsg(text, "bad");\n' +
'  locked = true;\n' +
'  setTimeout(function() { if (mode === "classic" && roundNo >= 10) { endGame("You finished all 10 rounds!"); } else if (mode === "blitz" && timeLeft <= 0) { endGame("Time is up!"); } else { startRound(); } }, 1800);\n' +
'}\n' +
'function shareGrid() {\n' +
'  var lines = ["Word Rush — Clue Blitz", (mode === "blitz" ? "Blitz" : "Classic") + " · " + score + " pts · " + solved + " solved"];\n' +
'  if (lastRoundRows.length) { lines.push(""); var i; for (i = 0; i < lastRoundRows.length; i++) lines.push(lastRoundRows[i]); }\n' +
'  return lines.join("\\n");\n' +
'}\n' +
'function endGame(title) {\n' +
'  over = true; stopTimer();\n' +
'  var isBest = saveBest();\n' +
'  $("overTitle").textContent = title;\n' +
'  $("finalScore").textContent = String(score);\n' +
'  $("finalSolved").textContent = String(solved);\n' +
'  $("finalStreak").textContent = String(bestStreak);\n' +
'  var acc = totalGuesses ? Math.round(correctGuesses / totalGuesses * 100) : 0;\n' +
'  $("finalAcc").textContent = acc + "%";\n' +
'  $("shareBox").textContent = shareGrid();\n' +
'  $("newBest").textContent = isBest ? "New personal best! \\uD83C\\uDF89" : "Personal best: " + bestScore() + " points.";\n' +
'  $("game").classList.add("hidden");\n' +
'  $("over").classList.remove("hidden");\n' +
'}\n' +
'function startGame() {\n' +
'  score = 0; streak = 0; bestStreak = 0; roundNo = 0; solved = 0; totalGuesses = 0; correctGuesses = 0; over = false; used = {};\n' +
'  pool = shuffle(WORDS.filter(function(w) { return diff === 0 || w.w.length === diff; }));\n' +
'  $("menu").classList.add("hidden");\n' +
'  $("over").classList.add("hidden");\n' +
'  $("game").classList.remove("hidden");\n' +
'  if (mode === "blitz") { timeMax = 60; timeLeft = 60; }\n' +
'  startRound();\n' +
'  startTimer();\n' +
'}\n' +
'function quitToMenu() {\n' +
'  over = true; stopTimer();\n' +
'  $("game").classList.add("hidden");\n' +
'  $("over").classList.add("hidden");\n' +
'  $("menu").classList.remove("hidden");\n' +
'  refreshBestLine();\n' +
'}\n' +
'function refreshBestLine() { $("bestLine").textContent = "Your best (" + (mode === "blitz" ? "Blitz" : "Classic") + ", " + (diff === 0 ? "mixed" : diff + " letters") + "): " + bestScore() + " points."; }\n' +
'document.addEventListener("keydown", function(e) {\n' +
'  if ($("game").classList.contains("hidden")) return;\n' +
'  if (e.key === "Enter" || e.key === "Backspace") { e.preventDefault(); press(e.key); }\n' +
'  else if (/^[a-zA-Z]$/.test(e.key)) { press(e.key.toLowerCase()); }\n' +
'});\n' +
'document.querySelectorAll("#diffSeg button").forEach(function(b) { b.onclick = function() { document.querySelectorAll("#diffSeg button").forEach(function(x) { x.classList.remove("on"); }); b.classList.add("on"); diff = parseInt(b.getAttribute("data-diff"), 10); refreshBestLine(); }; });\n' +
'document.querySelectorAll("#modeSeg button").forEach(function(b) { b.onclick = function() { document.querySelectorAll("#modeSeg button").forEach(function(x) { x.classList.remove("on"); }); b.classList.add("on"); mode = b.getAttribute("data-mode"); refreshBestLine(); }; });\n' +
'$("playBtn").onclick = startGame;\n' +
'$("againBtn").onclick = startGame;\n' +
'$("menuBtn").onclick = quitToMenu;\n' +
'$("quitBtn").onclick = quitToMenu;\n' +
'$("revealBtn").onclick = function() { if (!over && !locked) { stopTimer(); loseRound("The word was " + word.w.toUpperCase() + "."); } };\n' +
'$("copyBtn").onclick = function() {\n' +
'  var text = $("shareBox").textContent;\n' +
'  if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(function() { $("copyBtn").textContent = "Copied!"; setTimeout(function() { $("copyBtn").textContent = "Copy result"; }, 1500); }); }\n' +
'  else { var ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); $("copyBtn").textContent = "Copied!"; } catch (e) {} document.body.removeChild(ta); }\n' +
'};\n' +
'refreshBestLine();\n' +
'</script>\n' +
'</body>\n' +
'</html>\n';

const html = PAGE.replace('__WORDS_JSON__', () => JSON.stringify(WORDS));
if (html.indexOf('__WORDS_JSON__') !== -1 || html.indexOf('</html>') === -1) {
  throw new Error('generated page is incomplete: word list was not injected');
}
for (const len of [4, 5, 6]) {
  const count = WORDS.filter((entry) => entry.w.length === len).length;
  if (count < 20) {
    throw new Error('too few ' + len + '-letter words in words.json: ' + count);
  }
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR
  ? process.env.MAKEFUN_OUTPUT_DIR
  : fileURLToPath(new URL('./output', import.meta.url));
mkdirSync(outDir, { recursive: true });
const outPath = outDir.replace(/\/$/, '') + '/index.html';
writeFileSync(outPath, html, 'utf8');
chmodSync(outPath, 0o644);

const byLength: Record<number, number> = {};
for (const entry of WORDS) {
  byLength[entry.w.length] = (byLength[entry.w.length] || 0) + 1;
}
console.log('Word Rush — Clue Blitz');
console.log('Words loaded: ' + WORDS.length + ' (4 letters: ' + (byLength[4] || 0) + ', 5 letters: ' + (byLength[5] || 0) + ', 6 letters: ' + (byLength[6] || 0) + ')');
console.log('Wrote ' + outPath + ' (' + html.length + ' bytes)');
console.log('Open index.html in a browser to play: Classic (10 rounds, 90s each) or Blitz (60s, +5s per solve).');
