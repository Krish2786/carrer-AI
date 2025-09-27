document.addEventListener('DOMContentLoaded', () => {
    // --- Element References ---
    const menuToggleInside = document.getElementById('menu-toggle-inside');
    const menuToggleOutside = document.getElementById('menu-toggle-outside');
    const uploadArea = document.querySelector('.upload-area');
    const fileInput = document.getElementById('resume-file-input');
    const chooseFileBtn = document.getElementById('choose-file-btn');
    const analyzeBtn = document.getElementById('analyze-btn');
    const feedbackOutput = document.getElementById('feedback-output');
    const loadingBar = document.getElementById('loading-bar');
    const feedbackPlaceholder = document.getElementById('feedback-placeholder');
    const uploadText = document.getElementById('upload-text');

    let selectedFile = null;

    // --- Sidebar Menu Logic ---
    if (menuToggleInside) {
        menuToggleInside.addEventListener('click', () => document.body.classList.remove('sidebar-open'));
    }
    if (menuToggleOutside) {
        menuToggleOutside.addEventListener('click', () => document.body.classList.add('sidebar-open'));
    }

    // --- File Upload Logic ---
    if (uploadArea) {
        // Allow clicking the "Choose File" button to open the file dialog
        chooseFileBtn.addEventListener('click', () => fileInput.click());
        // Allow clicking the entire area to open the dialog as well
        uploadArea.addEventListener('click', () => fileInput.click());

        fileInput.addEventListener('change', () => {
            if (fileInput.files.length > 0) {
                selectedFile = fileInput.files[0];
                uploadText.textContent = `File selected: ${selectedFile.name}`;
            }
        });
    }
    
    // --- Resume Analysis Logic ---
    if (analyzeBtn) {
        analyzeBtn.addEventListener('click', async () => {
            if (!selectedFile) {
                alert('Please select a resume file first.');
                return;
            }

            // Show loading state
            feedbackPlaceholder.classList.add('hidden');
            feedbackOutput.innerHTML = ''; // Clear previous results
            loadingBar.classList.remove('hidden');

            const formData = new FormData();
            formData.append('resume', selectedFile);

            try {
                const response = await fetch('http://127.0.0.1:5000/analyze-resume', {
                    method: 'POST',
                    body: formData,
                });
                const data = await response.json();
                if (data.error) throw new Error(data.error);
                renderAnalysis(data);
            } catch (error) {
                feedbackOutput.innerHTML = `<p style="color: red;">Error: ${error.message}</p>`;
            } finally {
                // Hide loading bar once done
                loadingBar.classList.add('hidden');
            }
        });
    }

    function renderAnalysis(data) {
        const createList = (items) => {
            if (!items || items.length === 0) return '<p>None found.</p>';
            return `<ul>${items.map(item => `<li>${item}</li>`).join('')}</ul>`;
        };
        feedbackOutput.innerHTML = `
            <h4>Summary</h4>
            <p>${data.summary || 'No summary provided.'}</p>
            <h4>Strengths ✅</h4>
            ${createList(data.strengths)}
            <h4>Areas for Improvement 💡</h4>
            ${createList(data.improvements)}
            <h4>Overall Rating 🌟</h4>
            <p>${data.overallRating ? data.overallRating + '/10' : 'No rating provided.'}</p>
        `;
    }
});