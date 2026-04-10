import { GoogleGenerativeAI } from 'https://esm.run/@google/generative-ai';

// Elements
const nicheInput = document.getElementById('niche');
const generateBtn = document.getElementById('generateBtn');
const limitStatus = document.getElementById('limitStatus');
const loadingState = document.getElementById('loadingState');
const errorState = document.getElementById('errorState');
const errorMessage = document.getElementById('errorMessage');
const resultsSection = document.getElementById('resultsSection');
const paywallState = document.getElementById('paywallState');

const hooksContent = document.getElementById('hooksContent');
const scriptsContent = document.getElementById('scriptsContent');
const captionContent = document.getElementById('captionContent');

// State Keys
const LIMIT_KEY = 'reelrocket_limits';
const LAST_OUTPUT_KEY = 'reelrocket_last_output';

// IMPORTANT: The key is hardcoded as requested. 
// Replace 'YOUR_HARDCODED_API_KEY_HERE' with your real Gemini API key before distributing!
const API_KEY = 'YOUR_HARDCODED_API_KEY_HERE';

// Initialize
function init() {
    checkLimits();
    loadLastOutput();

    generateBtn.addEventListener('click', handleGenerate);

    // Setup copy buttons
    document.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const targetId = e.currentTarget.getAttribute('data-target');
            copyToClipboard(targetId, e.currentTarget);
        });
    });
}

function getLimits() {
    const defaultData = { date: new Date().toDateString(), count: 0 };
    try {
        const data = JSON.parse(localStorage.getItem(LIMIT_KEY));
        if (!data || data.date !== new Date().toDateString()) {
            return defaultData;
        }
        return data;
    } catch {
        return defaultData;
    }
}

function updateLimits() {
    const limits = getLimits();
    limits.count += 1;
    localStorage.setItem(LIMIT_KEY, JSON.stringify(limits));
    checkLimits();
}

function checkLimits() {
    const limits = getLimits();
    const remaining = Math.max(0, 3 - limits.count);
    
    if (remaining > 0) {
        limitStatus.innerHTML = `<span class="bg-green-500/20 text-green-400 text-xs px-2 py-1 rounded-md font-bold uppercase tracking-wider mr-2">Free Plan</span> ${remaining} of 3 free generations left today`;
    } else {
        limitStatus.innerHTML = `<span class="bg-red-500/20 text-red-400 text-xs px-2 py-1 rounded-md font-bold uppercase tracking-wider">Limit Reached</span>`;
        generateBtn.disabled = true;
        generateBtn.classList.add('opacity-50', 'cursor-not-allowed');
        // We do not immediately show the paywall state if they are just loading the page, 
        // we'll wait for them to click or attempt something. 
        // Or actually, let's just show it immediately so they know.
        showPaywall();
    }
}

function showPaywall() {
    resultsSection.classList.add('hidden');
    paywallState.classList.remove('hidden');
    // small delay for transition
    setTimeout(() => {
        paywallState.classList.remove('scale-95', 'opacity-0');
        paywallState.classList.add('scale-100', 'opacity-100');
        paywallState.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
}

function saveOutput(data) {
    localStorage.setItem(LAST_OUTPUT_KEY, JSON.stringify(data));
}

function loadLastOutput() {
    try {
        const data = JSON.parse(localStorage.getItem(LAST_OUTPUT_KEY));
        const limits = getLimits();
        if (data && limits.count < 3) {
            renderOutput(data);
            resultsSection.classList.remove('hidden');
        }
    } catch(e) {
        console.error('Error loading last output', e);
    }
}

// Copy logic
function copyToClipboard(elementId, btnElement) {
    const el = document.getElementById(elementId);
    let text = el.innerText;
    
    // For hooks and scripts, they might be structured with numbers/titles, so innerText is usually fine.
    
    navigator.clipboard.writeText(text).then(() => {
        const originalContent = btnElement.innerHTML;
        btnElement.innerHTML = `<i data-lucide="check" class="w-4 h-4 text-green-400"></i> Copied!`;
        lucide.createIcons();
        setTimeout(() => {
            btnElement.innerHTML = originalContent;
            lucide.createIcons();
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy: ', err);
    });
}

function showError(msg) {
    errorMessage.textContent = msg;
    errorState.classList.remove('hidden');
    loadingState.classList.add('hidden');
    lucide.createIcons();
}

function hideError() {
    errorState.classList.add('hidden');
}

// API Call Handling
async function handleGenerate() {
    const niche = nicheInput.value.trim();
    const limits = getLimits();

    if (limits.count >= 3) {
        showPaywall();
        return;
    }

    if (!niche) {
        showError("Please enter a niche or topic.");
        return;
    }

    if (API_KEY === 'YOUR_HARDCODED_API_KEY_HERE') {
        showError("Developer configuration required. Please replace the placeholder API key in app.js with your real Gemini API key.");
        return;
    }

    hideError();
    resultsSection.classList.add('hidden');
    paywallState.classList.add('hidden');
    
    loadingState.classList.remove('hidden');
    loadingState.classList.add('flex');
    loadingState.scrollIntoView({ behavior: 'smooth', block: 'center' });

    generateBtn.disabled = true;
    generateBtn.innerHTML = `<i data-lucide="loader" class="w-5 h-5 animate-spin"></i> Generating...`;
    lucide.createIcons();

    try {
        const genAI = new GoogleGenerativeAI(API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" }); 

        const prompt = `
You are a viral Instagram content expert.

Niche: ${niche}

Rules:
- Hooks must be extremely attention-grabbing
- Use curiosity, fear, or strong emotion
- Max 6 words per hook
- Avoid generic advice
- Make content feel like it will go viral

Return ONLY valid JSON:
{
  "hooks": ["..."],
  "scripts": [
    { "title": "...", "content": "..." }
  ],
  "caption": "Include CTA + exactly 10 hashtags"
}
`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        let textResult = response.text();
        
        // Cleanup markdown if AI ignores instructions
        if (textResult.startsWith('\`\`\`json')) {
            textResult = textResult.replace(/\`\`\`json/g, '').replace(/\`\`\`/g, '');
        }

        const data = JSON.parse(textResult.trim());
        
        updateLimits();
        saveOutput(data);
        renderOutput(data);

        loadingState.classList.remove('flex');
        loadingState.classList.add('hidden');
        resultsSection.classList.remove('hidden');
        
        // Auto scroll to results
        setTimeout(() => {
            resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);

    } catch (err) {
        console.error(err);
        showError(err.message || "An error occurred while generating content. Try again.");
        loadingState.classList.remove('flex');
        loadingState.classList.add('hidden');
    } finally {
        generateBtn.disabled = false;
        generateBtn.innerHTML = `<i data-lucide="sparkles" class="w-5 h-5"></i> Generate`;
        lucide.createIcons();
    }
}

function renderOutput(data) {
    // Render Hooks (Bigger Text, Premium Look)
    hooksContent.innerHTML = data.hooks.map((hook, i) => `
        <div class="bg-black/20 p-5 rounded-2xl border border-white/5 flex items-center gap-5 transform transition hover:-translate-y-1 hover:border-purple-500/50 shadow-sm">
            <span class="bg-gradient-to-br from-purple-500 to-pink-500 text-white w-10 h-10 flex items-center justify-center rounded-xl text-lg font-extrabold shrink-0 shadow-lg">${i+1}</span>
            <p class="text-white text-xl font-bold tracking-tight">${hook}</p>
        </div>
    `).join('');

    // Render Scripts
    scriptsContent.innerHTML = data.scripts.map((script, i) => `
        <div class="bg-black/20 p-6 rounded-2xl border border-white/5 flex flex-col h-full transform transition hover:-translate-y-1 hover:border-pink-500/50 shadow-sm">
            <h3 class="text-pink-400 font-extrabold text-sm mb-3 uppercase tracking-widest flex-shrink-0 flex items-center gap-2">
                <i data-lucide="video" class="w-4 h-4"></i> ${script.title}
            </h3>
            <p class="text-slate-300 text-base font-medium leading-relaxed flex-grow pt-2">${script.content}</p>
        </div>
    `).join('');

    // Render Caption
    captionContent.innerHTML = data.caption;
    lucide.createIcons();
}

// Start
init();
