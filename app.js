const $ = id => document.getElementById(id);
const baseVocabulary = window.VOCABULARY || [];
const customVocabulary = JSON.parse(
    localStorage.getItem('allughah_custom_vocab') || '[]'
);
let vocabularyState = JSON.parse(
    localStorage.getItem('allughah_vocabulary_state') || '{"overrides":{},"deletedIds":[]}'
);
let deletedVocabIds = new Set(vocabularyState.deletedIds || []);
const vocab = [
    ...baseVocabulary
        .filter(word => !deletedVocabIds.has(word.id))
        .map(word => ({ ...word, ...(vocabularyState.overrides[word.id] || {}) })),
    ...customVocabulary
];
const PAGE = 18;
const CATEGORY_ICONS = {
    'Anggota tubuh': '🧍',
    'Keluarga': '👨‍👩‍👧‍👦',
    'Sekolah dan pendidikan': '🏫',
    'Rumah dan perabotan': '🛋️',
    'Makanan dan minuman': '🍽️',
    'Hewan': '🐾',
    'Tumbuhan dan alam': '🌿',
    'Kata kerja': '⚡',
    'Kata sifat': '✨',
    'Waktu dan angka': '⏰',
    'Tempat dan transportasi': '🚌',
    'Aktivitas sehari-hari': '🗓️',
    'Salam dan sapaan': '👋'
};
const KIND_ICONS = {
    'Kata': '📝',
    'Ungkapan': '💬'
};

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

const defaultLessons = [
    {
        id: 'greetings',
        icon: '🌙',
        title: 'Salam dan sapaan',
        description: 'Mulai percakapan dengan salam dan sapaan sederhana.',
        category: 'Salam dan sapaan',
        content: 'Ucapkan السَّلَامُ عَلَيْكُمْ (as-salāmu ‘alaikum) saat bertemu. Jawabannya: وَعَلَيْكُمُ السَّلَامُ (wa ‘alaikumus-salām).\n\nSapaan waktu: صَبَاحُ الْخَيْرِ (ṣabāḥul-khair) untuk pagi hari dan مَسَاءُ الْخَيْرِ (masā’ul-khair) untuk sore atau malam hari.'
    },
    {
        id: 'introductions',
        icon: '🤝',
        title: 'Berkenalan',
        description: 'Perkenalkan nama dan tanyakan kabar lawan bicara.',
        category: 'Salam dan sapaan',
        content: 'Tanyakan nama dengan مَا اسْمُكَ؟ (mā ismuka?) kepada laki-laki atau مَا اسْمُكِ؟ (mā ismuki?) kepada perempuan.\n\nJawab: اِسْمِي ... (ismī ...) yang berarti “nama saya ...”. Untuk menanyakan kabar, gunakan كَيْفَ حَالُكَ؟ (kaifa ḥāluka?) kepada laki-laki atau كَيْفَ حَالُكِ؟ (kaifa ḥāluki?) kepada perempuan.'
    },
    {
        id: 'daily-expressions',
        icon: '💬',
        title: 'Ungkapan sehari-hari',
        description: 'Gunakan ungkapan sopan dalam percakapan harian.',
        category: 'Salam dan sapaan',
        content: 'شُكْرًا (syukran) berarti “terima kasih”, sedangkan عَفْوًا (‘afwan) dapat berarti “sama-sama” atau “permisi”.\n\nSaat berpamitan, ucapkan مَعَ السَّلَامَةِ (ma‘as-salāmah), yang berarti “sampai jumpa”. Dengarkan pelafalan melalui ikon suara pada kosakata.'
    }
];
const customLessons = JSON.parse(
    localStorage.getItem('allughah_custom_lessons') || '[]'
);
let lessonState = JSON.parse(
    localStorage.getItem('allughah_lesson_state') || '{"overrides":{},"deletedIds":[]}'
);
let deletedLessonIds = new Set(lessonState.deletedIds || []);
const lessons = [
    ...defaultLessons
        .filter(lesson => !deletedLessonIds.has(lesson.id))
        .map(lesson => ({ ...lesson, ...(lessonState.overrides[lesson.id] || {}) })),
    ...customLessons
];

// Progres belajar selalu dimulai dari 0 setiap aplikasi dibuka
let learned = new Set();
localStorage.removeItem('allughah_learn');

let categories = [...new Set(vocab.map(v => v.category))];
const sortedVocab = baseVocabulary
    .filter(word => !deletedVocabIds.has(word.id))
    .sort((a, b) => a.id - b.id);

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

customVocabulary.forEach(v => vocabLevelMap.set(v.id, 'Pemula'));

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
        const select = $(id);
        const selected = select.value;
        select.replaceChildren(select.options[0]);
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = `${categoryIcon(category)} ${category}`;
            select.append(option);
        });
        select.value = categories.includes(selected) ? selected : '';
    });

    $('categoryOptions').replaceChildren();
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category;
        option.label = `${categoryIcon(category)} ${category}`;
        $('categoryOptions').append(option);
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
        lessons: 'Materi & Kosakata',
        dictionary: 'Kamus Kosakata',
        flashcards: 'Flashcard',
        quiz: 'Kuis bahasa Arab',
        favorites: 'Kosakata favorit'
    })[name];

    $('sidebar').classList.remove('open');

    if (name === 'dictionary') renderDict();
    if (name === 'lessons') renderLessons();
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

function categoryIcon(category) {
    return CATEGORY_ICONS[category] || '📚';
}

function kindIcon(kind) {
    return KIND_ICONS[kind] || '📖';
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
            <div class="word-title"><span class="word-icon" aria-hidden="true">${esc(v.icon || '🗣️')}</span><div class="arabic" lang="ar" dir="rtl">${esc(v.arabic)}</div></div>
            <div>
                <button class="iconbtn" type="button" aria-label="Dengarkan ${esc(v.latin)}" data-speak="${v.id}">🔊</button>
                <button class="iconbtn ${favorites.has(v.id) ? 'faved' : ''}" data-fav="${v.id}">
                    ${favorites.has(v.id) ? '★' : '♡'}
                </button>
            </div>
        </div>
        <div class="latin">${esc(v.latin)}</div>
        <div class="meaning">${esc(v.meaning)}</div>
        <span class="tag category-tag"><span aria-hidden="true">${categoryIcon(v.category)}</span>${esc(v.category)}</span>
        <span class="tag kind-tag"><span aria-hidden="true">${kindIcon(v.kind)}</span>${esc(v.kind)}</span>
        <div class="entry-management">
            <button type="button" class="entry-edit" data-edit-vocab="${esc(v.id)}">✎ Ubah</button>
            <button type="button" class="entry-delete" data-delete-vocab="${esc(v.id)}">Hapus</button>
        </div>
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

    root.querySelectorAll('[data-edit-vocab]').forEach(button => {
        button.onclick = () => openEditor('vocab', button.dataset.editVocab);
    });

    root.querySelectorAll('[data-delete-vocab]').forEach(button => {
        button.onclick = () => deleteVocabulary(button.dataset.deleteVocab);
    });

    root.querySelectorAll('[data-edit-lesson]').forEach(button => {
        button.onclick = () => openEditor('lesson', button.dataset.editLesson);
    });

    root.querySelectorAll('[data-delete-lesson]').forEach(button => {
        button.onclick = () => deleteLesson(button.dataset.deleteLesson);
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

function renderLessons() {
    $('lessonGrid').innerHTML = lessons.map(lesson => {
        const examples = vocab
            .filter(word => word.category === lesson.category)
            .slice(0, 3);

        return `<details class="lesson-card">
            <summary>
                <span class="lesson-icon" aria-hidden="true">${esc(lesson.icon || '📖')}</span>
                <span class="lesson-summary">
                    <strong>${esc(lesson.title)}</strong>
                    <small>${esc(lesson.description)}</small>
                </span>
                <span class="lesson-arrow" aria-hidden="true">⌄</span>
            </summary>
            <div class="lesson-content">
                <p>${esc(lesson.content)}</p>
                ${examples.length ? `<h4>Kosakata terkait</h4>
                    <div class="lesson-examples">${examples.map(word => `
                        <div class="lesson-example">
                            <span class="arabic" lang="ar" dir="rtl">${esc(word.arabic)}</span>
                            <span>${esc(word.latin)} · ${esc(word.meaning)}</span>
                            <button class="iconbtn" type="button" aria-label="Dengarkan ${esc(word.latin)}" data-speak="${word.id}">🔊</button>
                        </div>`).join('')}
                    </div>` : ''}
            </div>
            <div class="lesson-management">
                <button type="button" class="entry-edit" data-edit-lesson="${esc(lesson.id)}">✎ Ubah materi</button>
                <button type="button" class="entry-delete" data-delete-lesson="${esc(lesson.id)}">Hapus materi</button>
            </div>
        </details>`;
    }).join('');

    bind($('lessonGrid'));
}

function refreshContentViews() {
    categories = [...new Set(vocab.map(word => word.category))];
    fillCats();
    stats();

    if ($('dictionary').classList.contains('active')) renderDict();
    if ($('favorites').classList.contains('active')) renderFav();
    if ($('lessons').classList.contains('active')) renderLessons();
    if ($('flashcards').classList.contains('active')) setupFlash();
    if (vocab.length) renderWordOfDay(vocab[0]);
}

function saveVocabularyState(nextState) {
    try {
        localStorage.setItem('allughah_vocabulary_state', JSON.stringify(nextState));
        vocabularyState = nextState;
        deletedVocabIds = new Set(nextState.deletedIds);
        return true;
    } catch (error) {
        console.error(error);
        alert('Perubahan kosakata tidak dapat disimpan di browser ini.');
        return false;
    }
}

function saveLessonState(nextState) {
    try {
        localStorage.setItem('allughah_lesson_state', JSON.stringify(nextState));
        lessonState = nextState;
        deletedLessonIds = new Set(nextState.deletedIds);
        return true;
    } catch (error) {
        console.error(error);
        alert('Perubahan materi tidak dapat disimpan di browser ini.');
        return false;
    }
}

function saveCustomVocabulary(nextItems) {
    try {
        localStorage.setItem('allughah_custom_vocab', JSON.stringify(nextItems));
        customVocabulary.splice(0, customVocabulary.length, ...nextItems);
        return true;
    } catch (error) {
        console.error(error);
        alert('Kosakata tidak dapat disimpan di browser ini.');
        return false;
    }
}

function saveCustomLessons(nextItems) {
    try {
        localStorage.setItem('allughah_custom_lessons', JSON.stringify(nextItems));
        customLessons.splice(0, customLessons.length, ...nextItems);
        return true;
    } catch (error) {
        console.error(error);
        alert('Materi tidak dapat disimpan di browser ini.');
        return false;
    }
}

function openEditor(type, id) {
    const isVocab = type === 'vocab';
    const entry = (isVocab ? vocab : lessons).find(item => String(item.id) === String(id));
    if (!entry) return;

    editingVocabId = isVocab ? entry.id : null;
    editingLessonId = isVocab ? null : entry.id;
    $('editVocabForm').classList.toggle('hidden', !isVocab);
    $('editLessonForm').classList.toggle('hidden', isVocab);
    $('editorTitle').textContent = isVocab ? 'Ubah kosakata' : 'Ubah materi';

    if (isVocab) {
        const fields = {
            arabic: 'editArabic',
            latin: 'editLatin',
            meaning: 'editMeaning',
            category: 'editCategory',
            kind: 'editKind',
            icon: 'editVocabIcon'
        };
        Object.entries(fields).forEach(([key, id]) => {
            $(id).value = entry[key] || (key === 'icon' ? '🗣️' : '');
        });
        $('editVocabStatus').textContent = '';
    } else {
        $('editLessonTitle').value = entry.title;
        $('editLessonDescription').value = entry.description;
        $('editLessonContent').value = entry.content;
        $('editLessonIcon').value = entry.icon || '📚';
        $('editLessonStatus').textContent = '';
    }

    $('entryEditor').classList.remove('hidden');
    (isVocab ? $('editArabic') : $('editLessonTitle')).focus();
}

function closeEditor() {
    $('entryEditor').classList.add('hidden');
    editingVocabId = null;
    editingLessonId = null;
}

function deleteVocabulary(id) {
    const word = vocab.find(item => String(item.id) === String(id));
    if (!word || !confirm(`Hapus kosakata "${word.arabic} — ${word.meaning}"?`)) return;

    const isBase = baseVocabulary.some(item => item.id === word.id);
    if (isBase) {
        const nextState = {
            overrides: { ...vocabularyState.overrides },
            deletedIds: [...new Set([...deletedVocabIds, word.id])]
        };
        delete nextState.overrides[word.id];
        if (!saveVocabularyState(nextState)) return;
    } else {
        const nextItems = customVocabulary.filter(item => item.id !== word.id);
        if (!saveCustomVocabulary(nextItems)) return;
    }

    const index = vocab.findIndex(item => item.id === word.id);
    if (index !== -1) vocab.splice(index, 1);
    favorites.delete(word.id);
    learned.delete(word.id);
    vocabLevelMap.delete(word.id);
    save();
    refreshContentViews();
}

function deleteLesson(id) {
    const lesson = lessons.find(item => String(item.id) === String(id));
    if (!lesson || !confirm(`Hapus materi "${lesson.title}"?`)) return;

    const isDefault = defaultLessons.some(item => item.id === lesson.id);
    if (isDefault) {
        const nextState = {
            overrides: { ...lessonState.overrides },
            deletedIds: [...new Set([...deletedLessonIds, lesson.id])]
        };
        delete nextState.overrides[lesson.id];
        if (!saveLessonState(nextState)) return;
    } else {
        const nextItems = customLessons.filter(item => item.id !== lesson.id);
        if (!saveCustomLessons(nextItems)) return;
    }

    const index = lessons.findIndex(item => item.id === lesson.id);
    if (index !== -1) lessons.splice(index, 1);
    renderLessons();
}

function nextVocabId() {
    return Math.max(0, ...vocab.map(word => Number(word.id) || 0)) + 1;
}

let vocabRowSequence = 0;
let lessonRowSequence = 0;
let editingVocabId = null;
let editingLessonId = null;

function addVocabEntryRow() {
    const container = $('vocabEntries');
    const rowId = `vocab-${++vocabRowSequence}`;
    const row = document.createElement('fieldset');
    row.className = 'entry-row vocab-entry';
    row.innerHTML = `
        <legend>Kosakata ${container.children.length + 1}</legend>
        <label for="${rowId}-arabic">Tulisan Arab</label>
        <input id="${rowId}-arabic" name="arabic" lang="ar" dir="rtl" required maxlength="100" placeholder="مَرْحَبًا">
        <label for="${rowId}-latin">Transliterasi</label>
        <input id="${rowId}-latin" name="latin" required maxlength="100" placeholder="marhaban">
        <label for="${rowId}-meaning">Arti bahasa Indonesia</label>
        <input id="${rowId}-meaning" name="meaning" required maxlength="160" placeholder="Selamat datang">
        <label for="${rowId}-category">Kategori</label>
        <input id="${rowId}-category" name="category" list="categoryOptions" required maxlength="50" placeholder="Salam dan sapaan">
        <label for="${rowId}-kind">Jenis</label>
        <select id="${rowId}-kind" name="kind">
            <option value="Kata">📝 Kata</option>
            <option value="Ungkapan">💬 Ungkapan</option>
        </select>
        <label for="${rowId}-icon">Ikon</label>
        <select id="${rowId}-icon" name="icon">
            <option value="🗣️">🗣️ Percakapan</option>
            <option value="🌅">🌅 Sapaan</option>
            <option value="🤝">🤝 Perkenalan</option>
            <option value="✨">✨ Ungkapan</option>
            <option value="📚">📚 Belajar</option>
        </select>`;
    container.append(row);
}

function addLessonEntryRow() {
    const container = $('lessonEntries');
    const rowId = `lesson-${++lessonRowSequence}`;
    const row = document.createElement('fieldset');
    row.className = 'entry-row lesson-entry';
    row.innerHTML = `
        <legend>Materi ${container.children.length + 1}</legend>
        <label for="${rowId}-title">Judul materi</label>
        <input id="${rowId}-title" name="title" required maxlength="80" placeholder="Contoh: Sapaan di pagi hari">
        <label for="${rowId}-description">Deskripsi singkat</label>
        <input id="${rowId}-description" name="description" required maxlength="140" placeholder="Ungkapan untuk memulai percakapan">
        <label class="full-row" for="${rowId}-content">Isi materi</label>
        <textarea class="full-row" id="${rowId}-content" name="content" required maxlength="1200" rows="4" placeholder="Tuliskan penjelasan atau contoh kalimat Arab..."></textarea>
        <label for="${rowId}-icon">Ikon materi</label>
        <select id="${rowId}-icon" name="icon">
            <option value="🌙">🌙 Salam</option>
            <option value="🌅">🌅 Sapaan</option>
            <option value="🤝">🤝 Perkenalan</option>
            <option value="💬">💬 Percakapan</option>
            <option value="✨">✨ Ungkapan</option>
            <option value="📚">📚 Belajar</option>
        </select>`;
    container.append(row);
}

addVocabEntryRow();
addLessonEntryRow();

const pendingVocabulary = [];
const pendingLessons = [];

function renderPendingVocabulary() {
    $('vocabPending').innerHTML = pendingVocabulary.length
        ? `<h4 class="pending-heading">Entri kosakata sementara (${pendingVocabulary.length})</h4>
            ${pendingVocabulary.map((entry, index) => `
                <article class="pending-entry">
                    <span class="pending-icon" aria-hidden="true">${esc(entry.icon || '🗣️')}</span>
                    <div class="pending-copy">
                        <strong lang="ar" dir="rtl">${esc(entry.arabic)}</strong>
                        <small>${esc(entry.latin)} · ${esc(entry.meaning)} · ${categoryIcon(entry.category)} ${esc(entry.category)}</small>
                    </div>
                    <button class="pending-remove" type="button" data-remove-pending-vocab="${index}" aria-label="Keluarkan kosakata dari daftar">×</button>
                </article>`).join('')}`
        : '<p class="pending-empty">Kosakata yang dimasukkan akan muncul di daftar ini untuk ditinjau.</p>';

    $('saveVocabEntries').disabled = pendingVocabulary.length === 0;
    $('saveVocabEntries').textContent = pendingVocabulary.length
        ? `Konfirmasi & Simpan ${pendingVocabulary.length} Kosakata`
        : 'Konfirmasi & Simpan';

    $('vocabPending').querySelectorAll('[data-remove-pending-vocab]').forEach(button => {
        button.onclick = () => {
            pendingVocabulary.splice(Number(button.dataset.removePendingVocab), 1);
            renderPendingVocabulary();
        };
    });
}

function renderPendingLessons() {
    $('lessonPending').innerHTML = pendingLessons.length
        ? `<h4 class="pending-heading">Entri materi sementara (${pendingLessons.length})</h4>
            ${pendingLessons.map((lesson, index) => `
                <article class="pending-entry">
                    <span class="pending-icon" aria-hidden="true">${esc(lesson.icon || '📖')}</span>
                    <div class="pending-copy">
                        <strong>${esc(lesson.title)}</strong>
                        <small>${esc(lesson.description)}</small>
                    </div>
                    <button class="pending-remove" type="button" data-remove-pending-lesson="${index}" aria-label="Keluarkan materi dari daftar">×</button>
                </article>`).join('')}`
        : '<p class="pending-empty">Materi yang dimasukkan akan muncul di daftar ini untuk ditinjau.</p>';

    $('saveLessonEntries').disabled = pendingLessons.length === 0;
    $('saveLessonEntries').textContent = pendingLessons.length
        ? `Konfirmasi & Simpan ${pendingLessons.length} Materi`
        : 'Konfirmasi & Simpan';

    $('lessonPending').querySelectorAll('[data-remove-pending-lesson]').forEach(button => {
        button.onclick = () => {
            pendingLessons.splice(Number(button.dataset.removePendingLesson), 1);
            renderPendingLessons();
        };
    });
}

$('vocabForm').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const entries = [...$('vocabEntries').querySelectorAll('.vocab-entry')].map(row => {
        const value = name => row.querySelector(`[name="${name}"]`).value.trim();
        return {
            arabic: value('arabic'),
            latin: value('latin'),
            meaning: value('meaning'),
            category: value('category'),
            kind: value('kind'),
            icon: value('icon')
        };
    });

    if (entries.some(entry => !entry.arabic || !entry.latin || !entry.meaning || !entry.category)) {
        $('vocabFormStatus').textContent = 'Lengkapi semua kolom pada setiap baris kosakata.';
        return;
    }

    pendingVocabulary.push(...entries);
    form.reset();
    $('vocabEntries').replaceChildren();
    addVocabEntryRow();
    renderPendingVocabulary();
    $('vocabFormStatus').textContent =
        `${entries.length} kosakata masuk daftar sementara. Tinjau, lalu konfirmasi untuk menyimpan.`;
});

$('lessonForm').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const entries = [...$('lessonEntries').querySelectorAll('.lesson-entry')].map(row => {
        const value = name => row.querySelector(`[name="${name}"]`).value.trim();
        return {
            icon: value('icon'),
            title: value('title'),
            description: value('description'),
            content: value('content'),
            category: ''
        };
    });

    if (entries.some(lesson => !lesson.title || !lesson.description || !lesson.content)) {
        $('lessonFormStatus').textContent = 'Lengkapi judul, deskripsi, dan isi pada setiap baris materi.';
        return;
    }

    pendingLessons.push(...entries);
    form.reset();
    $('lessonEntries').replaceChildren();
    addLessonEntryRow();
    renderPendingLessons();
    $('lessonFormStatus').textContent =
        `${entries.length} materi masuk daftar sementara. Tinjau, lalu konfirmasi untuk menyimpan.`;
});

$('saveVocabEntries').onclick = () => {
    if (!pendingVocabulary.length) return;
    if (!confirm(`Simpan ${pendingVocabulary.length} kosakata ke kamus?`)) return;

    let id = nextVocabId();
    const entries = pendingVocabulary.map(entry => ({ ...entry, id: id++ }));
    if (!saveCustomVocabulary([...customVocabulary, ...entries])) return;

    vocab.push(...entries);
    entries.forEach(entry => vocabLevelMap.set(entry.id, 'Pemula'));
    const count = entries.length;
    pendingVocabulary.length = 0;
    renderPendingVocabulary();
    refreshContentViews();
    $('vocabFormStatus').textContent = `${count} kosakata berhasil disimpan ke kamus.`;
};

$('saveLessonEntries').onclick = () => {
    if (!pendingLessons.length) return;
    if (!confirm(`Simpan ${pendingLessons.length} materi ke koleksi?`)) return;

    const timestamp = Date.now();
    const entries = pendingLessons.map((lesson, index) => ({
        ...lesson,
        id: `custom-${timestamp}-${index}`
    }));
    if (!saveCustomLessons([...customLessons, ...entries])) return;

    lessons.push(...entries);
    const count = entries.length;
    pendingLessons.length = 0;
    renderPendingLessons();
    renderLessons();
    $('lessonFormStatus').textContent = `${count} materi berhasil disimpan ke koleksi.`;
};

$('editVocabForm').addEventListener('submit', event => {
    event.preventDefault();
    if (editingVocabId === null) return;

    const entry = vocab.find(item => String(item.id) === String(editingVocabId));
    if (!entry) return;

    const values = new FormData(event.currentTarget);
    const updated = {
        arabic: String(values.get('arabic')).trim(),
        latin: String(values.get('latin')).trim(),
        meaning: String(values.get('meaning')).trim(),
        category: String(values.get('category')).trim(),
        kind: String(values.get('kind')),
        icon: String(values.get('icon'))
    };

    if (Object.values(updated).some(value => !value)) {
        $('editVocabStatus').textContent = 'Semua kolom kosakata harus diisi.';
        return;
    }

    const isBase = baseVocabulary.some(item => item.id === entry.id);
    if (isBase) {
        const nextState = {
            ...vocabularyState,
            overrides: { ...vocabularyState.overrides, [entry.id]: updated }
        };
        if (!saveVocabularyState(nextState)) return;
    } else {
        const nextItems = customVocabulary.map(item =>
            item.id === entry.id ? { ...item, ...updated } : item
        );
        if (!saveCustomVocabulary(nextItems)) return;
    }

    Object.assign(entry, updated);
    closeEditor();
    refreshContentViews();
});

$('editLessonForm').addEventListener('submit', event => {
    event.preventDefault();
    if (editingLessonId === null) return;

    const lesson = lessons.find(item => String(item.id) === String(editingLessonId));
    if (!lesson) return;

    const values = new FormData(event.currentTarget);
    const updated = {
        title: String(values.get('title')).trim(),
        description: String(values.get('description')).trim(),
        content: String(values.get('content')).trim(),
        icon: String(values.get('icon'))
    };

    if (Object.values(updated).some(value => !value)) {
        $('editLessonStatus').textContent = 'Semua kolom materi harus diisi.';
        return;
    }

    const isDefault = defaultLessons.some(item => item.id === lesson.id);
    if (isDefault) {
        const nextState = {
            ...lessonState,
            overrides: { ...lessonState.overrides, [lesson.id]: updated }
        };
        if (!saveLessonState(nextState)) return;
    } else {
        const nextItems = customLessons.map(item =>
            item.id === lesson.id ? { ...item, ...updated } : item
        );
        if (!saveCustomLessons(nextItems)) return;
    }

    Object.assign(lesson, updated);
    closeEditor();
    renderLessons();
});

$('closeEditor').onclick = closeEditor;
$('entryEditor').onclick = event => {
    if (event.target === $('entryEditor')) closeEditor();
};
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('entryEditor').classList.contains('hidden')) {
        closeEditor();
    }
});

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