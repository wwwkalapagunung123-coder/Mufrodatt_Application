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

let favorites = new Set(JSON.parse(localStorage.getItem('allughah_fav') || '[]'));
let learned = new Set(JSON.parse(localStorage.getItem('allughah_learn') || '[]'));

const categories = [...new Set(vocab.map(v => v.category))];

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
        // Bunyi klik halus untuk tombol Sebelumnya, Berikutnya, Soal berikutnya
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.06);
    } else if (type === 'flip') {
        // Bunyi "wush" lembut saat membalik kartu
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.09);
    } else if (type === 'correct') {
        // Bunyi "ting-ting!" naik untuk jawaban kuis yang benar
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now);       // Nada D5
        osc.frequency.setValueAtTime(880, now + 0.1);    // Nada A5
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now);
        osc.stop(now + 0.32);
    } else if (type === 'wrong') {
        // Bunyi "tetot" rendah untuk jawaban kuis yang kurang tepat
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
    return `<article class="vocab-card"><div class="cardtop"><div class="arabic" lang="ar" dir="rtl">${esc(v.arabic)}</div><div><button class="iconbtn" data-speak="${v.id}">🔊</button> <button class="iconbtn ${favorites.has(v.id) ? 'faved' : ''}" data-fav="${v.id}">${favorites.has(v.id) ? '★' : '♡'}</button></div></div><div class="latin">${esc(v.latin)}</div><div class="meaning">${esc(v.meaning)}</div><span class="tag">${esc(v.category)}</span><span class="tag">${v.kind}</span></article>`;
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
            favorites.has(id) ? favorites.delete(id) : favorites.add(id);
            save();
            if (onFavoriteChange) {
                onFavoriteChange();
                return;
            }
            $('favorites').classList.contains('active') ? renderFav() : renderDict();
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
    $('resultCount').textContent = `Menampilkan ${list.length.toLocaleString('id-ID')} entri`;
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
    $('favoriteResultCount').textContent = `${list.length} kosakata tersimpan`;
    $('favoriteGrid').innerHTML = list.map(template).join('') ||
        '<p>Belum ada favorit. Tekan ikon ♡ pada kartu kosakata untuk menyimpannya.</p>';
    bind($('favoriteGrid'));
}

function setupFlash() {
    flashList = vocab.filter(v => !$('flashCategory').value || v.category === $('flashCategory').value);
    flashIndex = flashIndex % flashList.length;
    showFlash();
}

function showFlash() {
    if (!flashList.length) return;

    let v = flashList[flashIndex];
    $('flashArabic').textContent = v.arabic;
    $('flashLatin').textContent = v.latin;
    $('flashAnswer').textContent = v.meaning;
    $('flashProgress').textContent = `Kartu ${flashIndex + 1} dari ${flashList.length}`;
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
    sfx('click');
    flashIndex = (flashIndex + 1) % flashList.length;
    showFlash();
};
$('flashPrev').onclick = () => {
    sfx('click');
    flashIndex = (flashIndex - 1 + flashList.length) % flashList.length;
    showFlash();
};
$('flashCategory').onchange = setupFlash;

function startQuiz() {
    questions = [...vocab].sort(() => Math.random() - .5).slice(0, 10);
    qIndex = 0;
    score = 0;
    answered = false;
    $('quizPanel').classList.remove('hidden');
    $('quizResult').classList.add('hidden');
    question();
}

function question() {
    let q = questions[qIndex];
    answered = false;
    $('quizCounter').textContent = `${qIndex + 1} / 10`;
    $('quizProgress').style.width = `${(qIndex + 1) * 10}%`;
    $('quizArabic').textContent = q.arabic;
    $('quizLatin').textContent = q.latin;
    $('quizFeedback').textContent = '';
    $('quizNext').disabled = true;
    $('quizNext').textContent = qIndex === 9 ? 'Lihat hasil' : 'Soal berikutnya →';

    let opts = [q];
    while (opts.length < 4) {
        let x = vocab[Math.floor(Math.random() * vocab.length)];
        if (!opts.some(y => y.meaning === x.meaning)) opts.push(x);
    }

    opts.sort(() => Math.random() - .5);
    $('quizOptions').innerHTML = opts
        .map(x => `<button class="option" data-id="${x.id}">${esc(x.meaning)}</button>`)
        .join('');
    $('quizOptions').querySelectorAll('button').forEach(button => {
        button.onclick = () => answer(+button.dataset.id, q);
    });
}

function answer(id, q) {
    if (answered) return;

    answered = true;
    let ok = id === q.id;
    if (ok) {
        score++;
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

    $('quizFeedback').textContent = ok ? '✓ Tepat sekali!' : 'Belum tepat. Jawaban: ' + q.meaning;
    $('quizNext').disabled = false;
    learned.add(q.id);
    save();
}

$('quizNext').onclick = () => {
    sfx('click');
    if (qIndex < 9) {
        qIndex++;
        question();
    } else {
        $('quizPanel').classList.add('hidden');
        $('quizResult').classList.remove('hidden');
        $('resultScore').textContent = `${score} / 10`;
        $('resultTitle').textContent = score >= 8
            ? 'مُمْتَاز! Luar biasa!'
            : score >= 5
                ? 'Bagus, terus berlatih!'
                : 'Tetap semangat belajar!';
        $('resultMessage').textContent = `Kamu menjawab ${score} dari 10 soal dengan benar.`;
    }
}

function init() {
    fillCats();
    stats();
    const word = vocab[(new Date().getDate() * 7) % vocab.length];
    renderWordOfDay(word);
    startQuiz();
}

function renderWordOfDay(word) {
    $('wordOfDay').innerHTML = `
        <div class="daily-heading">
            <small class="daily-label">KOSAKATA HARI INI</small>
            <button class="iconbtn" id="refreshWord" type="button" aria-label="Acak kosakata lain" title="Acak kosakata lain">
                ↻ Acak
            </button>
        </div>`;

    $('wordOfDay').insertAdjacentHTML('beforeend', template(word));
    bind($('wordOfDay'), () => renderWordOfDay(word));
    $('refreshWord').onclick = () => {
        const options = vocab.filter(item => item.id !== word.id);
        if (!options.length) return;
        const nextWord = options[Math.floor(Math.random() * options.length)];
        renderWordOfDay(nextWord);
    };
}

init();
