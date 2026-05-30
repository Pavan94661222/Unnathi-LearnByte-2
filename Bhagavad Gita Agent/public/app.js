document.addEventListener('DOMContentLoaded', () => {
    const generateBtn = document.getElementById('generateBtn');
    const topicInput = document.getElementById('topicInput');
    const resultDiv = document.getElementById('result');
    const loadingDiv = document.getElementById('loading');
    const emptyState = document.getElementById('emptyState');

    generateBtn.addEventListener('click', async () => {
        const topic = topicInput.value.trim();
        
        // UI State: Loading
        emptyState.classList.add('hidden');
        resultDiv.classList.add('hidden');
        loadingDiv.classList.remove('hidden');
        generateBtn.disabled = true;
        generateBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Seeking...';

        try {
            const response = await fetch('/api/generate-sloka', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ topic })
            });

            const result = await response.json();

            if (result.success) {
                displayResult(result.data);
            } else {
                alert('Error seeking wisdom: ' + result.error);
            }
        } catch (error) {
            console.error('Fetch error:', error);
            alert('An error occurred. Please try again.');
        } finally {
            loadingDiv.classList.add('hidden');
            generateBtn.disabled = false;
            generateBtn.innerHTML = '<i class="fas fa-dharmachakra mr-2"></i> Get Wisdom';
        }
    });

    function displayResult(data) {
        resultDiv.classList.remove('hidden');

        document.getElementById('chapterNum').textContent = data.chapter;
        document.getElementById('verseNum').textContent = data.verse;
        document.getElementById('slokaText').textContent = data.sloka;
        document.getElementById('transliteration').textContent = data.transliteration;

        document.getElementById('englishTrans').textContent = data.english.translation;
        document.getElementById('englishExpl').textContent = data.english.explanation;

        document.getElementById('kannadaTrans').textContent = data.kannada.translation;
        document.getElementById('kannadaExpl').textContent = data.kannada.explanation;

        document.getElementById('whatsappPreview').textContent = data.whatsappMessage;
    }

    // Allow Enter key to trigger generation
    topicInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            generateBtn.click();
        }
    });
});
