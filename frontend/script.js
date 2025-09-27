document.addEventListener('DOMContentLoaded', () => {
    // --- Element References ---
    const menuToggleInside = document.getElementById('menu-toggle-inside');
    const menuToggleOutside = document.getElementById('menu-toggle-outside');
    const profileForm = document.getElementById('profile-form');
    const resultsContainer = document.getElementById('results-container');
    const adviceOutput = document.getElementById('advice-output');
    const followUpSection = document.getElementById('follow-up-section');
    const followUpForm = document.getElementById('follow-up-form');
    const followUpInput = document.getElementById('follow-up-input');
    const conversationHistory = document.getElementById('conversation-history');

    // --- State Management ---
    let currentAdviceContext = "";
    
    // --- Event Listeners ---
    if (menuToggleInside) {
        menuToggleInside.addEventListener('click', () => document.body.classList.remove('sidebar-open'));
    }
    if (menuToggleOutside) {
        menuToggleOutside.addEventListener('click', () => document.body.classList.add('sidebar-open'));
    }
    if (profileForm) {
        profileForm.addEventListener('submit', handleInitialSubmit);
    }
    if (followUpForm) {
        followUpForm.addEventListener('submit', handleFollowUpSubmit);
    }

    // --- Core API & Rendering Functions ---
    async function handleInitialSubmit(event) {
        event.preventDefault();
        const inputs = {
            interests: document.getElementById('interests').value,
            skills: document.getElementById('skills').value,
            background: document.getElementById('background').value
        };
        if (!inputs.interests || !inputs.skills || !inputs.background) {
            alert('Please fill in all fields.'); return;
        }

        resultsContainer.classList.remove('hidden');
        adviceOutput.innerHTML = '<p>Generating your personalized career plan...</p>';
        followUpSection.classList.add('hidden');
        conversationHistory.innerHTML = '';

        try {
            const response = await fetch('http://127.0.0.1:5000/advice', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(inputs),
            });
            const data = await response.json();
            if (data.error) throw new Error(data.error);
            
            renderAdvice(data);

        } catch (error) {
            adviceOutput.innerHTML = `<p style="color: red;">Error: ${error.message}</p>`;
        }
    }
    
    function renderAdvice(data) {
        currentAdviceContext = JSON.stringify(data, null, 2);
        const careerCardsHTML = data.careerPaths.map(path => `
            <div class="career-card">
                <h3>${path.rank}. ${path.title}</h3>
                <p>${path.description}</p>
                <p class="suitability"><strong>Suitability:</strong> ${path.suitability}</p>
            </div>`).join('');
        adviceOutput.innerHTML = `
            <div class="introduction">${data.introduction}</div>
            ${careerCardsHTML}
            <div class="roadmap-section career-card">
                <h3>${data.detailedRoadmap.title}</h3>
                <ul>${data.detailedRoadmap.steps.map(step => `<li>${step}</li>`).join('')}</ul>
            </div>
            <div class="motivation-section career-card">
                <p>${data.motivationalMessage}</p>
            </div>`;
        resultsContainer.classList.remove('hidden');
        followUpSection.classList.remove('hidden');
    }

    async function handleFollowUpSubmit(event) {
        event.preventDefault();
        const question = followUpInput.value.trim();
        if (!question) return;

        addMessageToConversation('user', question);
        followUpInput.value = '';

        try {
            const response = await fetch('http://127.0.0.1:5000/follow-up', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ context: currentAdviceContext, question: question }),
            });
            const data = await response.json();
            addMessageToConversation('ai', data.answer);
        } catch (error) {
            addMessageToConversation('ai', 'Sorry, I encountered an error.');
        }
    }

    function addMessageToConversation(sender, text) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `chat-message ${sender}-message`;
        messageDiv.textContent = text;
        conversationHistory.appendChild(messageDiv);
        conversationHistory.scrollTop = conversationHistory.scrollHeight;
    }
    // --- QUIZ FEATURE ---
    const startQuizBtn = document.getElementById('start-quiz-btn');
    const quizModal = document.getElementById('quiz-modal');
    const quizQuestionEl = document.getElementById('quiz-question');
    const quizOptionsEl = document.getElementById('quiz-options');
    const quizFeedbackEl = document.getElementById('quiz-feedback');
    const quizNextBtn = document.getElementById('quiz-next-btn');
    const skillInput = document.getElementById('skill-to-verify');

    let currentQuiz = [];
    let currentQuestionIndex = 0;
    let score = 0;

    startQuizBtn.addEventListener('click', async () => {
        const skill = skillInput.value.trim();
        if (!skill) {
            alert('Please enter a skill to test.');
            return;
        }

        try {
            // Show a loading state
            quizQuestionEl.textContent = `Generating a quiz for ${skill}...`;
            quizOptionsEl.innerHTML = '';
            quizFeedbackEl.textContent = '';
            quizModal.classList.remove('hidden');

            const response = await fetch('http://127.0.0.1:5000/generate-quiz', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ skill: skill }),
            });

            const data = await response.json();
            if (data.error) throw new Error(data.error);

            currentQuiz = data.questions;
            currentQuestionIndex = 0;
            score = 0;
            displayQuestion();

        } catch (error) {
            quizQuestionEl.textContent = 'Error';
            quizFeedbackEl.textContent = `Could not generate quiz: ${error.message}`;
        }
    });

    function displayQuestion() {
        quizOptionsEl.innerHTML = '';
        quizFeedbackEl.textContent = '';
        quizNextBtn.textContent = 'Next';

        const question = currentQuiz[currentQuestionIndex];
        quizQuestionEl.textContent = question.question;

        question.options.forEach((option, index) => {
            const button = document.createElement('button');
            button.textContent = option;
            button.onclick = () => handleOptionClick(index, question.correctAnswerIndex);
            quizOptionsEl.appendChild(button);
        });
    }

    function handleOptionClick(selectedIndex, correctIndex) {
        const optionButtons = quizOptionsEl.querySelectorAll('button');
        
        // Disable all buttons after an answer is chosen
        optionButtons.forEach(button => button.disabled = true);

        if (selectedIndex === correctIndex) {
            score++;
            optionButtons[selectedIndex].classList.add('correct');
            quizFeedbackEl.textContent = "Correct!";
            quizFeedbackEl.style.color = '#34a853';
        } else {
            optionButtons[selectedIndex].classList.add('incorrect');
            optionButtons[correctIndex].classList.add('correct'); // Show the correct answer
            quizFeedbackEl.textContent = "Sorry, that's not right.";
            quizFeedbackEl.style.color = '#ea4335';
        }

        if (currentQuestionIndex === currentQuiz.length - 1) {
            quizNextBtn.textContent = 'Finish';
        }
    }

    quizNextBtn.addEventListener('click', () => {
        // Reset button styles
        quizOptionsEl.querySelectorAll('button').forEach(btn => {
            btn.classList.remove('correct', 'incorrect');
            btn.disabled = false;
        });

        if (currentQuestionIndex < currentQuiz.length - 1) {
            currentQuestionIndex++;
            displayQuestion();
        } else {
            // End of quiz
            quizModal.classList.add('hidden');
            alert(`Quiz finished! You scored ${score} out of ${currentQuiz.length}.`);
        }
    });
});