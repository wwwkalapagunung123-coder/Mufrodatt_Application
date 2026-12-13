const $ = id => document.getElementById(id);
const vocab = window.VOCABULARY || [];
const PAGE = 18;

let page = 1;
let flashIndex = 0;
let flashList = [];
let questions = [];
let qIndex = 0;
let score = 0;
let answered = false;

let favorites = new Set(
    JSON.parse(localStorage.getItem('allughah_fav') || '[]')
);

// Progres belajar selalu dimulai dari 0 setiap aplikasi dibuka
let learned = new Set();
localStorage.removeItem('allughah_learn');

const categories = [...new Set(vocab.map(v => v.category))];
const sortedVocab = [...vocab].sort((a, b) => a.id - b.id);

const vocabLevelMap = new Map(
    sortedVocab.map((v, index) => {
        const total = sortedVocab.length;

        let level;

        if (index < Math.ceil(total / 3)) {
            level = 'Pemula';
        } else if (index < Math.ceil((total * 2) / 3)) {
            level = 'Menengah';
        } else {
            level = 'Lanjutan';
        }

        return [v.id, level];
    })
);

function save() {
    localStorage.setItem('allughah_fav', JSON.stringify([...favorites]));
    localStorage.setItem('allughah_learn', JSON.stringify([...learned]));
    stats();
}

function stats() {
    $('totalCount').textContent = vocab.length.toLocaleString('id-ID');

    document.querySelectorAll('[data-total]').forEach(el => {
        el.textContent = vocab.length.toLocaleString('id-ID');
    });

    $('learnedCount').textContent = learned.size.toLocaleString('id-ID');
    $('favoriteCount').textContent = favorites.size.toLocaleString('id-ID');
}

function fillCats() {
    ['categoryFilter', 'flashCategory'].forEach(id => {
        categories.forEach(category => {
            let option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            $(id).append(option);
        });
    });
}

function go(name) {
    document.querySelectorAll('.view').forEach(view => {
        view.classList.toggle('active', view.id === name);
    });

    document.querySelectorAll('[data-view]').forEach(button => {
        button.classList.toggle('active', button.dataset.view === name);
    });

    $('pageTitle').textContent = ({
        dashboard: 'Selamat datang!',
        dictionary: 'Kamus kosakata',
        flashcards: 'Flashcard',
        quiz: 'Kuis bahasa Arab',
        favorites: 'Kosakata favorit'
    })[name];

    $('sidebar').classList.remove('open');

    if (name === 'dictionary') renderDict();
    if (name === 'favorites') renderFav();
    if (name === 'flashcards') setupFlash();
}

document.querySelectorAll('[data-view]').forEach(button => {
    button.onclick = () => go(button.dataset.view);
});

document.querySelectorAll('[data-go]').forEach(button => {
    button.onclick = () => go(button.dataset.go);
});

$('menuBtn').onclick = () => $('sidebar').classList.toggle('open');

$('today').textContent = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
}).format(new Date());

function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[c]));
}

function speak(word) {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
        alert('Browser ini belum mendukung suara.');
        return;
    }

    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(word.arabic);
    utterance.lang = 'ar-SA';
    utterance.rate = .82;
    utterance.onerror = event => {
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
            alert('Suara tidak dapat diputar. Pastikan suara bahasa Arab tersedia di browser.');
        }
    };
    synthesis.speak(utterance);
}
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function sfx(type) {
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'click') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.06);

    } else if (type === 'flip') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.09);

    } else if (type === 'correct') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.1);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now);
        osc.stop(now + 0.32);

    } else if (type === 'wrong') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(175, now);
        osc.frequency.linearRampToValueAtTime(135, now + 0.28);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
    }
}

function template(v) {
    return `<article class="vocab-card">
        <div class="cardtop">
            <div class="arabic" lang="ar" dir="rtl">${esc(v.arabic)}</div>
            <div>
                <button class="iconbtn" data-speak="${v.id}">🔊</button>
                <button class="iconbtn ${favorites.has(v.id) ? 'faved' : ''}" data-fav="${v.id}">
                    ${favorites.has(v.id) ? '★' : '♡'}
                </button>
            </div>
        </div>
        <div class="latin">${esc(v.latin)}</div>
        <div class="meaning">${esc(v.meaning)}</div>
        <span class="tag">${esc(v.category)}</span>
        <span class="tag">${v.kind}</span>
    </article>`;
}

function bind(root, onFavoriteChange) {
    root.querySelectorAll('[data-speak]').forEach(button => {
        button.onclick = () => {
            const word = vocab.find(v => String(v.id) === button.dataset.speak);
            if (word) speak(word);
        };
    });

    root.querySelectorAll('[data-fav]').forEach(button => {
        button.onclick = () => {
            let id = +button.dataset.fav;

            favorites.has(id)
                ? favorites.delete(id)
                : favorites.add(id);

            save();

            if (onFavoriteChange) {
                onFavoriteChange();
                return;
            }

            $('favorites').classList.contains('active')
                ? renderFav()
                : renderDict();
        };
    });
}

function renderDict() {
    let q = $('searchInput').value.toLowerCase().trim();
    let cat = $('categoryFilter').value;
    let kind = $('kindFilter').value;

    let list = vocab.filter(v =>
        (!cat || v.category === cat) &&
        (!kind || v.kind === kind) &&
        (!q || [v.arabic, v.latin, v.meaning, v.category].join(' ').toLowerCase().includes(q))
    );

    let pages = Math.max(1, Math.ceil(list.length / PAGE));

    page = Math.min(page, pages);

    $('vocabGrid').innerHTML = list
        .slice((page - 1) * PAGE, page * PAGE)
        .map(template)
        .join('') || '<p>Kosakata tidak ditemukan.</p>';

    $('resultCount').textContent =
        `Menampilkan ${list.length.toLocaleString('id-ID')} entri`;

    $('pageInfo').textContent = `Halaman ${page} dari ${pages}`;

    $('prevPage').disabled = page === 1;
    $('nextPage').disabled = page === pages;

    bind($('vocabGrid'));
}

$('searchInput').oninput = () => {
    page = 1;
    renderDict();
};

$('categoryFilter').onchange = () => {
    page = 1;
    renderDict();
};

$('kindFilter').onchange = () => {
    page = 1;
    renderDict();
};

$('prevPage').onclick = () => {
    page--;
    renderDict();
};

$('nextPage').onclick = () => {
    page++;
    renderDict();
};

function renderFav() {
    let list = vocab.filter(v => favorites.has(v.id));

    $('favoriteResultCount').textContent =
        `${list.length} kosakata tersimpan`;

    $('favoriteGrid').innerHTML = list.map(template).join('') ||
        '<p>Belum ada favorit. Tekan ikon ♡ pada kartu kosakata untuk menyimpannya.</p>';

    bind($('favoriteGrid'));
}

function setupFlash() {
    flashList = vocab.filter(v =>
        !$('flashCategory').value || v.category === $('flashCategory').value
    );

    flashIndex = flashList.length
        ? flashIndex % flashList.length
        : 0;

    showFlash();
}

function showFlash() {
    if (!flashList.length) return;

    let v = flashList[flashIndex];

    $('flashArabic').textContent = v.arabic;
    $('flashLatin').textContent = v.latin;
    $('flashAnswer').textContent = v.meaning;

    $('flashProgress').textContent =
        `Kartu ${flashIndex + 1} dari ${flashList.length}`;

    $('flashCard').classList.remove('flipped');

    learned.add(v.id);
    save();
}

function flip() {
    sfx('flip');
    $('flashCard').classList.toggle('flipped');
}

$('flashCard').onclick = flip;
$('flipCard').onclick = flip;

$('flashSpeak').onclick = () => {
    if (flashList.length) speak(flashList[flashIndex]);
};

$('flashNext').onclick = () => {
    if (!flashList.length) return;

    sfx('click');
    flashIndex = (flashIndex + 1) % flashList.length;
    showFlash();
};

$('flashPrev').onclick = () => {
    if (!flashList.length) return;

    sfx('click');
    flashIndex = (flashIndex - 1 + flashList.length) % flashList.length;
    showFlash();
};

$('flashCategory').onchange = setupFlash;


// ==========================================
// SISTEM KUIS AL-LUGHAH
// ==========================================

let quizName = '';
let quizLevel = '';
let quizTotal = 10;
let quizCorrect = 0;

let quizStats = JSON.parse(
    localStorage.getItem('allughah_quiz_stats') ||
    '{"attempts":0,"correct":0,"totalScore":0,"best":0,"history":[]}'
);

// Menampilkan statistik
function renderQuizStats() {
    const average = quizStats.attempts
        ? Math.round(quizStats.totalScore / quizStats.attempts)
        : 0;

    $('statAttempts').textContent = quizStats.attempts;
    $('statCorrect').textContent = quizStats.correct;
    $('statAverage').textContent = average;
    $('statBest').textContent = quizStats.best;

    if (!quizStats.history.length) {
        $('quizHistory').innerHTML =
            '<p>Belum ada riwayat kuis.</p>';
        return;
    }

    $('quizHistory').innerHTML = quizStats.history.map(item => `
        <div class="history-item">
            <div>
                <strong>${esc(item.name)}</strong>
                <small>${esc(item.level)} · ${esc(item.date)}</small>
            </div>
            <b>${item.score}/100</b>
        </div>
    `).join('');
}

// Menyimpan statistik
function saveQuizStats() {
    localStorage.setItem(
        'allughah_quiz_stats',
        JSON.stringify(quizStats)
    );

    renderQuizStats();
}


// Memuat ulang statistik dan riwayat dari localStorage
function refreshQuizStats() {
    try {
        const saved = JSON.parse(
            localStorage.getItem('allughah_quiz_stats') || '{}'
        );

        quizStats = {
            attempts: Number(saved.attempts) || 0,
            correct: Number(saved.correct) || 0,
            totalScore: Number(saved.totalScore) || 0,
            best: Number(saved.best) || 0,
            history: Array.isArray(saved.history)
                ? saved.history
                : []
        };

        renderQuizStats();
    } catch (error) {
        alert('Data statistik tidak dapat dibaca.');
        console.error(error);
    }
}

// Menghapus seluruh statistik dan riwayat kuis
function resetQuizStats() {
    const confirmation = confirm(
        'Apakah kamu yakin ingin menghapus seluruh statistik dan riwayat kuis?\n\nData yang dihapus tidak dapat dikembalikan.'
    );

    if (!confirmation) return;

    quizStats = {
        attempts: 0,
        correct: 0,
        totalScore: 0,
        best: 0,
        history: []
    };

    saveQuizStats();

    alert('Statistik dan riwayat kuis berhasil direset.');
}

// Tombol refresh
$('refreshQuizStats').onclick = refreshQuizStats;

// Tombol reset
$('resetQuizStats').onclick = resetQuizStats;


// Informasi level
$('quizLevel').onchange = () => {
    const descriptions = {
        Pemula: 'Pelajari kosakata dasar dan ungkapan sederhana.',
        Menengah: 'Uji pemahaman kosakata sehari-hari.',
        Lanjutan: 'Tantang kemampuanmu dengan kosakata kompleks.'
    };

    $('levelInfo').textContent =
        'Level ' + $('quizLevel').value + ': ' +
        descriptions[$('quizLevel').value];
};

// Mengacak urutan array
function shuffleArray(items) {
    const result = [...items];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}

// Memulai kuis
function startQuiz() {
    quizName = $('quizName').value.trim();
    quizLevel = $('quizLevel').value;

    if (!quizName) {
        alert('Silakan masukkan nama pengguna terlebih dahulu.');
        $('quizName').focus();
        return;
    }

    const pool = vocab.filter(v => getLevelById(v.id) === quizLevel);

    const uniqueMeanings = new Set(
        pool.map(v => String(v.meaning).trim().toLowerCase())
    );

    if (uniqueMeanings.size < 4) {
        alert(
            'Kosakata dengan arti yang berbeda pada level ' + quizLevel +
            ' belum mencukupi. Minimal diperlukan 4 arti yang berbeda.'
        );
        return;
    }

    questions = shuffleArray(pool)
        .slice(0, Math.min(quizTotal, pool.length));

    qIndex = 0;
    score = 0;
    quizCorrect = 0;
    answered = false;

    $('quizSetup').classList.add('hidden');
    $('quizResult').classList.add('hidden');
    $('quizPanel').classList.remove('hidden');

    $('quizUser').textContent = 'Peserta: ' + quizName;
    $('quizLevelLabel').textContent = 'Level: ' + quizLevel;
    $('quizScoreLive').textContent = 'Skor: 0';

    question();
}

// Menampilkan pertanyaan
function question() {
    const q = questions[qIndex];

    answered = false;

    $('quizCounter').textContent =
        `${qIndex + 1} / ${questions.length}`;

    $('quizProgress').style.width =
        `${((qIndex + 1) / questions.length) * 100}%`;

    $('quizArabic').textContent = q.arabic;
    $('quizLatin').textContent = q.latin;

    $('quizFeedback').textContent = '';
    $('quizNext').disabled = true;

    $('quizNext').textContent =
        qIndex === questions.length - 1
            ? 'Lihat hasil'
            : 'Soal berikutnya →';

    const pool = vocab.filter(v => getLevelById(v.id) === quizLevel);

    // Menghindari pilihan jawaban dengan arti yang sama
    const usedMeanings = new Set([
        String(q.meaning).trim().toLowerCase()
    ]);

    const distractors = [];

    for (const item of shuffleArray(pool)) {
        const meaningKey = String(item.meaning).trim().toLowerCase();

        if (item.id === q.id || usedMeanings.has(meaningKey)) {
            continue;
        }

        usedMeanings.add(meaningKey);
        distractors.push(item);

        if (distractors.length === 3) break;
    }

    const opts = shuffleArray([q, ...distractors]);

    $('quizOptions').innerHTML = opts.map(x => `
        <button class="option" data-id="${x.id}">
            ${esc(x.meaning)}
        </button>
    `).join('');

    $('quizOptions').querySelectorAll('button').forEach(button => {
        button.onclick = () => answer(+button.dataset.id, q);
    });
}

// Memeriksa jawaban
function answer(id, q) {
    if (answered) return;

    answered = true;

    const ok = id === q.id;

    if (ok) {
        score++;
        quizCorrect++;
        sfx('correct');
    } else {
        sfx('wrong');
    }

    $('quizOptions').querySelectorAll('button').forEach(button => {
        button.disabled = true;

        if (+button.dataset.id === q.id) {
            button.classList.add('correct');
        } else if (+button.dataset.id === id) {
            button.classList.add('wrong');
        }
    });

    $('quizFeedback').textContent = ok
        ? '✓ Tepat sekali!'
        : 'Belum tepat. Jawaban: ' + q.meaning;

    $('quizScoreLive').textContent =
        'Skor: ' + Math.round((score / questions.length) * 100);

    $('quizNext').disabled = false;

    learned.add(q.id);
    save();
}

// Menyelesaikan kuis
function finishQuiz() {
    const total = questions.length;
    const wrong = total - score;
    const finalScore = Math.round((score / total) * 100);

    $('quizPanel').classList.add('hidden');
    $('quizResult').classList.remove('hidden');

    $('resultUser').textContent = 'Peserta: ' + quizName;
    $('resultScore').textContent = finalScore + ' / 100';

    $('resultLevel').textContent = quizLevel;
    $('resultCorrect').textContent = score;
    $('resultWrong').textContent = wrong;

    $('resultTitle').textContent = finalScore >= 80
        ? 'مُمْتَاز! Luar biasa!'
        : finalScore >= 60
            ? 'Bagus, terus berlatih!'
            : 'Jangan menyerah!';

    $('resultMessage').textContent =
        `Kamu menjawab ${score} dari ${total} soal dengan benar.`;

    // Simpan statistik
    quizStats.attempts++;
    quizStats.correct += score;
    quizStats.totalScore += finalScore;
    quizStats.best = Math.max(quizStats.best, finalScore);

    quizStats.history.unshift({
        name: quizName,
        level: quizLevel,
        score: finalScore,
        date: new Date().toLocaleDateString('id-ID')
    });

    quizStats.history = quizStats.history.slice(0, 10);

    saveQuizStats();
}

// Tombol mulai
$('startQuiz').onclick = startQuiz;

// Tombol soal berikutnya
$('quizNext').onclick = () => {
    sfx('click');

    if (qIndex < questions.length - 1) {
        qIndex++;
        question();
    } else {
        finishQuiz();
    }
};

// Mendapatkan level berdasarkan ID kosakata
function getLevelById(id) {
    return vocabLevelMap.get(id);
}

// Kembali ke persiapan kuis
$('backQuizSetup').onclick = () => {
    $('quizResult').classList.add('hidden');
    $('quizSetup').classList.remove('hidden');
};

// Inisialisasi aplikasi
function init() {
    fillCats();
    stats();
    renderQuizStats();

    if (vocab.length > 0) {
        const word = vocab[(new Date().getDate() * 7) % vocab.length];
        renderWordOfDay(word);
    }
}

// Kosakata hari ini
function renderWordOfDay(word) {
    $('wordOfDay').innerHTML = `
        <div class="daily-heading">
            <small class="daily-label">KOSAKATA HARI INI</small>
            <button class="iconbtn" id="refreshWord" type="button"
                aria-label="Acak kosakata lain"
                title="Acak kosakata lain">
                ↻ Acak
            </button>
        </div>`;

    $('wordOfDay').insertAdjacentHTML('beforeend', template(word));

    bind($('wordOfDay'), () => renderWordOfDay(word));

    $('refreshWord').onclick = () => {
        const options = vocab.filter(item => item.id !== word.id);

        if (!options.length) return;

        const nextWord = options[
            Math.floor(Math.random() * options.length)
        ];

        renderWordOfDay(nextWord);
    };
}

// Jalankan aplikasi
init();