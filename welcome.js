const welcomeScreen = document.getElementById("welcomeScreen");
const startLearning = document.getElementById("startLearning");

let greetingStarted = false;
function playGreeting() {

    if (!("speechSynthesis" in window)) return;
    if (greetingStarted) return;

    greetingStarted = true;

    window.speechSynthesis.cancel();

    const voices = window.speechSynthesis.getVoices();

    // Cari suara Arab
    const arabicVoice = voices.find(voice =>
        voice.lang.toLowerCase().startsWith("ar")
    );

    // Cadangan jika suara Arab tidak tersedia
    const indonesianVoice = voices.find(voice =>
        voice.lang.toLowerCase().startsWith("id")
    );

    const selectedVoice = arabicVoice || indonesianVoice;

    const greeting = new SpeechSynthesisUtterance(
        arabicVoice
            ? "السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ"
            : "Assalamu'alaikum warohmatullohi wabarokatuh"
    );

    if (selectedVoice) {
        greeting.voice = selectedVoice;
        greeting.lang = selectedVoice.lang;
    } else {
        greeting.lang = "id-ID";
    }

    greeting.rate = 0.85;
    greeting.pitch = 1;
    greeting.volume = 1;

    window.speechSynthesis.speak(greeting);
}

if (startLearning && welcomeScreen) {

    startLearning.addEventListener("click", function () {

        // Putar salam ketika tombol diklik
        playGreeting();

        // Hilangkan opening
        welcomeScreen.classList.add("hide");

    });

}
