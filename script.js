// ==================== 전역 변수 및 설정 ====================
const CONFIG = {
    API_KEY_STORAGE: 'musicbank_gemini_api_key',
    GEMINI_API_URL: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent',
    MAX_RETRIES: 3,
    RETRY_DELAY: 1000,
    CHARACTER_LIMIT: 1000,
    LOADING_MESSAGES: [
        '창의적인 아이디어를 생각하는 중...',
        '감성적인 가사를 구상하는 중...',
        '멜로디와 어울리는 단어를 찾는 중...',
        '완벽한 노래를 만드는 중...',
        '마지막 점검을 하는 중...'
    ]
};

// DOM 요소들
const elements = {
    // API 관련
    apiKey: document.getElementById('apiKey'),
    toggleApiKey: document.getElementById('toggleApiKey'),
    saveApiKey: document.getElementById('saveApiKey'),
    testApiKey: document.getElementById('testApiKey'),
    apiStatus: document.getElementById('apiStatus'),
    apiCardStatus: document.getElementById('apiCardStatus'),
    apiCollapseBtn: document.getElementById('apiCollapseBtn'),
    apiCardBody: document.getElementById('apiCardBody'),
    
    // 입력 폼
    songTopic: document.getElementById('songTopic'),
    musicGenre: document.getElementById('musicGenre'),
    songMood: document.getElementById('songMood'),
    songLength: document.getElementById('songLength'),
    songLanguage: document.getElementById('songLanguage'),
    charCount: document.getElementById('charCount'),
    
    // 고급 설정
    advancedToggle: document.getElementById('advancedToggle'),
    advancedContent: document.getElementById('advancedContent'),
    
    // 생성 버튼
    generateBtn: document.getElementById('generateLyrics'),
    btnText: document.querySelector('.btn-text'),
    btnLoading: document.querySelector('.btn-loading'),
    
    // 로딩 및 결과
    loadingSection: document.getElementById('loadingSection'),
    loadingText: document.getElementById('loadingText'),
    progressBar: document.getElementById('progressBar'),
    resultSection: document.getElementById('resultSection'),
    regenerateBtn: document.getElementById('regenerateBtn'),
    
    // 출력 영역
    lyricsOutput: document.getElementById('lyricsOutput'),
    styleOutput: document.getElementById('styleOutput'),
    sunoOutput: document.getElementById('sunoOutput'),
    
    // 탭
    tabBtns: document.querySelectorAll('.tab-btn'),
    tabPanes: document.querySelectorAll('.tab-pane'),
    
    // 복사 버튼
    copyBtns: document.querySelectorAll('.copy-btn'),
    
    // 토스트
    toast: document.getElementById('toast')
};

// 애플리케이션 상태
const state = {
    isGenerating: false,
    currentLoadingStep: 0,
    lastGeneratedData: null,
    retryCount: 0
};

// ==================== 초기화 ====================
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    loadSavedApiKey();
    setupEventListeners();
    updateCharacterCount();
    setupTabSystem();
    
    // 페이지 로드 애니메이션
    setTimeout(() => {
        document.body.classList.add('loaded');
    }, 100);
}

// ==================== 이벤트 리스너 설정 ====================
function setupEventListeners() {
    // API 키 관련
    elements.toggleApiKey?.addEventListener('click', toggleApiKeyVisibility);
    elements.saveApiKey?.addEventListener('click', saveApiKey);
    elements.testApiKey?.addEventListener('click', testApiConnection);
    elements.apiCollapseBtn?.addEventListener('click', toggleApiSection);
    elements.apiKey?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') saveApiKey();
    });
    
    // 입력 폼
    elements.songTopic?.addEventListener('input', updateCharacterCount);
    elements.songTopic?.addEventListener('keydown', handleTextareaShortcuts);
    
    // 고급 설정
    elements.advancedToggle?.addEventListener('click', toggleAdvancedOptions);
    
    // 생성 및 재생성
    elements.generateBtn?.addEventListener('click', generateLyrics);
    elements.regenerateBtn?.addEventListener('click', regenerateLyrics);
    
    // 복사 버튼
    elements.copyBtns?.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const type = e.currentTarget.dataset.copy;
            copyToClipboard(type);
        });
    });
    
    // 전역 이벤트
    window.addEventListener('beforeunload', handlePageUnload);
    window.addEventListener('unhandledrejection', handleGlobalError);
}

// ==================== API 키 관리 ====================
function loadSavedApiKey() {
    try {
        const savedKey = localStorage.getItem(CONFIG.API_KEY_STORAGE);
        if (savedKey && elements.apiKey) {
            elements.apiKey.value = savedKey;
            updateApiStatus('저장된 API 키가 로드되었습니다.', 'success');
            updateApiCardStatus(true);
            
            if (elements.testApiKey) {
                elements.testApiKey.style.display = 'inline-flex';
            }
        }
    } catch (error) {
        console.error('API 키 로드 실패:', error);
    }
}

function toggleApiKeyVisibility() {
    if (!elements.apiKey || !elements.toggleApiKey) return;
    
    const isPassword = elements.apiKey.type === 'password';
    elements.apiKey.type = isPassword ? 'text' : 'password';
    
    const icon = elements.toggleApiKey.querySelector('i');
    if (icon) {
        icon.className = isPassword ? 'fas fa-eye-slash' : 'fas fa-eye';
    }
}

async function saveApiKey() {
    const apiKey = elements.apiKey?.value.trim();
    
    if (!apiKey) {
        updateApiStatus('API 키를 입력해주세요.', 'error');
        elements.apiKey?.focus();
        return;
    }
    
    if (!isValidApiKey(apiKey)) {
        updateApiStatus('올바른 API 키 형식이 아닙니다.', 'error');
        return;
    }
    
    try {
        localStorage.setItem(CONFIG.API_KEY_STORAGE, apiKey);
        updateApiStatus('API 키가 안전하게 저장되었습니다.', 'success');
        updateApiCardStatus(true);
        
        if (elements.testApiKey) {
            elements.testApiKey.style.display = 'inline-flex';
        }
        
        showToast('API 키가 저장되었습니다! 이제 가사를 생성할 수 있습니다.');
        
        // API 키가 저장되면 자동으로 접기
        setTimeout(() => {
            collapseApiSection();
        }, 1500);
        
    } catch (error) {
        console.error('API 키 저장 실패:', error);
        updateApiStatus('API 키 저장에 실패했습니다.', 'error');
    }
}

async function testApiConnection() {
    const apiKey = elements.apiKey?.value.trim();
    
    if (!apiKey) {
        updateApiStatus('먼저 API 키를 입력해주세요.', 'error');
        return;
    }
    
    updateApiStatus('API 연결을 테스트하는 중...', 'info');
    
    try {
        const response = await fetch(`${CONFIG.GEMINI_API_URL}?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: 'Hello' }] }],
                generationConfig: { maxOutputTokens: 10 }
            })
        });
        
        if (response.ok) {
            updateApiStatus('API 연결이 성공적으로 확인되었습니다!', 'success');
            updateApiCardStatus(true);
        } else {
            throw new Error(`HTTP ${response.status}`);
        }
    } catch (error) {
        updateApiStatus('API 연결에 실패했습니다. 키를 확인해주세요.', 'error');
        updateApiCardStatus(false);
    }
}

function isValidApiKey(key) {
    // Gemini API 키 형식 검증 (기본적인 형태만 확인)
    return key && key.length > 20 && /^[A-Za-z0-9_-]+$/.test(key);
}

function updateApiStatus(message, type) {
    if (!elements.apiStatus) return;
    
    elements.apiStatus.textContent = message;
    elements.apiStatus.className = `status-message ${type}`;
    
    // 자동 숨김 (에러가 아닌 경우)
    if (type !== 'error') {
        setTimeout(() => {
            if (elements.apiStatus) {
                elements.apiStatus.textContent = '';
                elements.apiStatus.className = 'status-message';
            }
        }, 5000);
    }
}

function updateApiCardStatus(isConnected) {
    if (!elements.apiCardStatus) return;
    
    if (isConnected) {
        elements.apiCardStatus.className = 'card-status connected';
        elements.apiCardStatus.innerHTML = '<i class="fas fa-circle"></i> 연결됨';
    } else {
        elements.apiCardStatus.className = 'card-status';
        elements.apiCardStatus.innerHTML = '<i class="fas fa-circle"></i> 연결 안됨';
    }
}

function toggleApiSection() {
    if (!elements.apiCardBody || !elements.apiCollapseBtn) return;
    
    const isCollapsed = elements.apiCardBody.classList.contains('collapsed');
    
    if (isCollapsed) {
        expandApiSection();
    } else {
        collapseApiSection();
    }
}

function collapseApiSection() {
    if (!elements.apiCardBody || !elements.apiCollapseBtn) return;
    
    elements.apiCardBody.classList.add('collapsed');
    elements.apiCollapseBtn.classList.add('collapsed');
}

function expandApiSection() {
    if (!elements.apiCardBody || !elements.apiCollapseBtn) return;
    
    elements.apiCardBody.classList.remove('collapsed');
    elements.apiCollapseBtn.classList.remove('collapsed');
}

// ==================== 입력 폼 관리 ====================
function updateCharacterCount() {
    if (!elements.songTopic || !elements.charCount) return;
    
    const length = elements.songTopic.value.length;
    elements.charCount.textContent = length;
    
    // 글자 수 제한 검사
    if (length > CONFIG.CHARACTER_LIMIT) {
        elements.charCount.style.color = 'var(--warning-color, #f59e0b)';
        elements.songTopic.style.borderColor = 'var(--warning-color, #f59e0b)';
    } else {
        elements.charCount.style.color = 'var(--gray-500)';
        elements.songTopic.style.borderColor = 'var(--gray-200)';
    }
}

function handleTextareaShortcuts(e) {
    // Ctrl+Enter로 생성하기
    if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        generateLyrics();
    }
}

function toggleAdvancedOptions() {
    if (!elements.advancedToggle || !elements.advancedContent) return;
    
    const isActive = elements.advancedToggle.classList.contains('active');
    
    if (isActive) {
        elements.advancedToggle.classList.remove('active');
        elements.advancedContent.classList.remove('show');
    } else {
        elements.advancedToggle.classList.add('active');
        elements.advancedContent.classList.add('show');
    }
}

// ==================== 가사 생성 ====================
async function generateLyrics() {
    if (state.isGenerating) return;
    
    const validation = validateInputs();
    if (!validation.isValid) {
        showToast(validation.message, 'error');
        return;
    }
    
    try {
        state.isGenerating = true;
        state.retryCount = 0;
        
        showLoadingState(true);
        hideResult();
        
        const result = await performGeneration();
        
        if (result.success) {
            state.lastGeneratedData = result.data;
            displayResults(result.data);
            showResult();
            showToast('멋진 노래가 완성되었습니다! 🎵');
        } else {
            throw new Error(result.error);
        }
        
    } catch (error) {
        console.error('가사 생성 오류:', error);
        handleGenerationError(error);
    } finally {
        state.isGenerating = false;
        showLoadingState(false);
    }
}

async function regenerateLyrics() {
    if (!state.lastGeneratedData) {
        generateLyrics();
        return;
    }
    
    showToast('새로운 버전을 생성하는 중...', 'info');
    await generateLyrics();
}

function validateInputs() {
    const apiKey = elements.apiKey?.value.trim();
    const topic = elements.songTopic?.value.trim();
    
    if (!apiKey) {
        elements.apiKey?.focus();
        return { isValid: false, message: 'API 키를 먼저 입력하고 저장해주세요.' };
    }
    
    if (!topic) {
        elements.songTopic?.focus();
        return { isValid: false, message: '노래 주제를 입력해주세요.' };
    }
    
    if (topic.length > CONFIG.CHARACTER_LIMIT) {
        elements.songTopic?.focus();
        return { isValid: false, message: `주제는 ${CONFIG.CHARACTER_LIMIT}자 이내로 입력해주세요.` };
    }
    
    return { isValid: true };
}

async function performGeneration() {
    const formData = collectFormData();
    
    for (let attempt = 1; attempt <= CONFIG.MAX_RETRIES; attempt++) {
        try {
            updateLoadingProgress((attempt - 1) * 33);
            
            const response = await callGeminiAPI(formData);
            
            updateLoadingProgress(100);
            
            return {
                success: true,
                data: parseGeneratedContent(response, formData)
            };
            
        } catch (error) {
            console.warn(`생성 시도 ${attempt} 실패:`, error.message);
            
            if (attempt < CONFIG.MAX_RETRIES) {
                updateLoadingText(`연결 재시도 중... (${attempt}/${CONFIG.MAX_RETRIES})`);
                await sleep(CONFIG.RETRY_DELAY * attempt);
            } else {
                throw error;
            }
        }
    }
}

function collectFormData() {
    return {
        topic: elements.songTopic?.value.trim() || '',
        genre: elements.musicGenre?.value || '',
        mood: elements.songMood?.value || '',
        length: elements.songLength?.value || 'normal',
        language: elements.songLanguage?.value || 'korean'
    };
}

async function callGeminiAPI(formData) {
    const prompt = createPrompt(formData);
    const apiKey = elements.apiKey?.value.trim();
    
    const response = await fetch(`${CONFIG.GEMINI_API_URL}?key=${apiKey}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            contents: [{
                parts: [{ text: prompt }]
            }],
            generationConfig: {
                temperature: 0.8,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 3000,
            },
            safetySettings: [
                {
                    category: "HARM_CATEGORY_HARASSMENT",
                    threshold: "BLOCK_MEDIUM_AND_ABOVE"
                },
                {
                    category: "HARM_CATEGORY_HATE_SPEECH",
                    threshold: "BLOCK_MEDIUM_AND_ABOVE"
                }
            ]
        })
    });
    
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `HTTP ${response.status}: API 요청 실패`);
    }
    
    const data = await response.json();
    
    if (!data.candidates?.[0]?.content?.parts?.[0]?.text) {
        throw new Error('API 응답에서 텍스트를 찾을 수 없습니다.');
    }
    
    return data.candidates[0].content.parts[0].text;
}

function createPrompt(formData) {
    const genreText = formData.genre ? getGenreDescription(formData.genre) : '';
    const moodText = formData.mood ? getMoodDescription(formData.mood) : '';
    const lengthText = getLengthDescription(formData.length);
    const languageText = getLanguageDescription(formData.language);
    
    return `당신은 세계적으로 유명한 전문 작사가입니다. 다음 요구사항에 맞는 완벽한 노래 가사와 음악 스타일을 창작해주세요.

🎵 작사 요청사항:
주제: ${formData.topic}
${genreText ? `장르: ${genreText}` : ''}
${moodText ? `분위기: ${moodText}` : ''}
길이: ${lengthText}
언어: ${languageText}

📝 응답 형식 (정확히 이 형식을 따라주세요):

[가사]
(여기에 완성된 가사를 작성해주세요. 절(Verse), 후렴(Chorus), 브릿지(Bridge) 구조를 명확히 표시해주세요.)

[음악 스타일]
(SUNO AI에서 사용할 수 있는 구체적인 음악 스타일 태그들을 영어로 제공해주세요. 예: upbeat pop, emotional ballad, acoustic folk)

🎯 창작 가이드라인:
1. 가사는 ${languageText}로 작성하되, 자연스럽고 감동적으로 만들어주세요
2. [Verse 1], [Chorus], [Verse 2], [Chorus], [Bridge], [Final Chorus] 등의 구조를 명시해주세요
3. 각 섹션의 역할을 분명히 하고, 스토리텔링이 있는 가사로 만들어주세요
4. SUNO AI에 최적화된 스타일 태그를 제안해주세요 (장르, 템포, 악기, 분위기 등)
5. 노래하기 좋은 리듬감과 운율을 고려해주세요
6. 감정적 몰입도가 높은 가사로 만들어주세요

지금 시작해주세요!`;
}

function getGenreDescription(genre) {
    const descriptions = {
        'pop': '팝 (현대적이고 대중적인)',
        'ballad': '발라드 (감성적이고 서정적인)',
        'rock': '록 (강렬하고 역동적인)',
        'hiphop': '힙합 (리드미컬하고 도시적인)',
        'rnb': 'R&B (부드럽고 소울풀한)',
        'folk': '포크 (어쿠스틱하고 자연스러운)',
        'electronic': '일렉트로닉 (미래적이고 신시사이저 기반)',
        'indie': '인디 (독창적이고 대안적인)',
        'jazz': '재즈 (복잡하고 즉흥적인)',
        'country': '컨트리 (시골적이고 전통적인)'
    };
    return descriptions[genre] || genre;
}

function getMoodDescription(mood) {
    const descriptions = {
        'happy': '밝고 신나는 분위기',
        'sad': '슬프고 감성적인 분위기',
        'romantic': '로맨틱하고 사랑스러운 분위기',
        'energetic': '에너지틱하고 활기찬 분위기',
        'calm': '차분하고 평온한 분위기',
        'nostalgic': '향수를 불러일으키는 분위기',
        'hopeful': '희망적이고 긍정적인 분위기',
        'dramatic': '드라마틱하고 극적인 분위기'
    };
    return descriptions[mood] || mood;
}

function getLengthDescription(length) {
    const descriptions = {
        'short': '짧은 곡 (1-2분, 간결한 구성)',
        'normal': '일반 길이 (2-3분, 표준 구성)',
        'long': '긴 곡 (3-4분, 확장된 구성)'
    };
    return descriptions[length] || descriptions.normal;
}

function getLanguageDescription(language) {
    const descriptions = {
        'korean': '한국어',
        'english': '영어',
        'mixed': '한국어와 영어 혼합'
    };
    return descriptions[language] || descriptions.korean;
}

function parseGeneratedContent(content, formData) {
    try {
        // 가사와 스타일 구분
        const lyricsMatch = content.match(/\[가사\]([\s\S]*?)(?=\[음악 스타일\]|$)/i);
        const styleMatch = content.match(/\[음악 스타일\]([\s\S]*?)$/i);
        
        let lyrics = lyricsMatch ? lyricsMatch[1].trim() : content;
        let style = styleMatch ? styleMatch[1].trim() : generateDefaultStyle(formData);
        
        // 빈 섹션 처리
        if (!lyrics || lyrics.length < 50) {
            lyrics = content; // 전체 콘텐츠를 가사로 사용
        }
        
        if (!style || style.length < 10) {
            style = generateDefaultStyle(formData);
        }
        
        // SUNO AI 양식 생성
        const sunoFormat = createSunoFormat(lyrics, style, formData);
        
        return {
            lyrics: lyrics,
            style: style,
            sunoFormat: sunoFormat
        };
        
    } catch (error) {
        console.error('콘텐츠 파싱 오류:', error);
        return {
            lyrics: content,
            style: generateDefaultStyle(formData),
            sunoFormat: createSunoFormat(content, generateDefaultStyle(formData), formData)
        };
    }
}

function generateDefaultStyle(formData) {
    const genreStyles = {
        'pop': 'upbeat pop, catchy melody, modern production, radio-friendly',
        'ballad': 'emotional ballad, piano driven, heartfelt vocals, slow tempo',
        'rock': 'energetic rock, electric guitar, powerful drums, driving beat',
        'hiphop': 'hip hop beat, rhythmic flow, urban sound, bass-heavy',
        'rnb': 'smooth R&B, soulful vocals, groovy bassline, jazzy chords',
        'folk': 'acoustic folk, storytelling, warm vocals, organic instruments',
        'electronic': 'electronic dance, synthesizers, upbeat tempo, digital sound',
        'indie': 'indie alternative, unique sound, creative arrangement, atmospheric',
        'jazz': 'jazz fusion, complex harmony, improvisation, sophisticated',
        'country': 'country music, acoustic guitar, storytelling, traditional'
    };
    
    let baseStyle = genreStyles[formData.genre] || 'melodic, emotional, well-produced';
    
    // 분위기에 따른 추가 태그
    const moodTags = {
        'happy': ', uplifting, joyful',
        'sad': ', melancholic, emotional',
        'romantic': ', romantic, intimate',
        'energetic': ', high-energy, driving',
        'calm': ', peaceful, relaxing',
        'nostalgic': ', nostalgic, wistful',
        'hopeful': ', uplifting, inspiring',
        'dramatic': ', dramatic, cinematic'
    };
    
    if (formData.mood && moodTags[formData.mood]) {
        baseStyle += moodTags[formData.mood];
    }
    
    return baseStyle;
}

function createSunoFormat(lyrics, style, formData) {
    return `[Style Description]
${style}

[Mood & Genre]
Genre: ${formData.genre ? getGenreDescription(formData.genre) : 'Auto-selected'}
Mood: ${formData.mood ? getMoodDescription(formData.mood) : 'Auto-selected'}
Language: ${getLanguageDescription(formData.language)}

[Song Structure & Lyrics]
${lyrics}

[Production Notes for SUNO AI]
- 위의 가사와 스타일을 기반으로 노래를 생성해주세요
- ${getLanguageDescription(formData.language)} 발음을 자연스럽게 처리해주세요
- 감정적인 표현과 멜로디의 조화를 중시해주세요
- 각 섹션의 역할에 맞는 멜로디 변화를 만들어주세요

[Theme]
${formData.topic}`;
}

// ==================== 로딩 상태 관리 ====================
function showLoadingState(show) {
    if (!elements.loadingSection || !elements.generateBtn) return;
    
    if (show) {
        elements.loadingSection.style.display = 'block';
        elements.generateBtn.disabled = true;
        elements.btnText.style.display = 'none';
        elements.btnLoading.style.display = 'flex';
        
        startLoadingAnimation();
        
        // 로딩 섹션으로 스크롤
        setTimeout(() => {
            elements.loadingSection.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center' 
            });
        }, 100);
        
    } else {
        elements.loadingSection.style.display = 'none';
        elements.generateBtn.disabled = false;
        elements.btnText.style.display = 'flex';
        elements.btnLoading.style.display = 'none';
        
        stopLoadingAnimation();
    }
}

function startLoadingAnimation() {
    state.currentLoadingStep = 0;
    updateLoadingText(CONFIG.LOADING_MESSAGES[0]);
    updateLoadingProgress(0);
    
    // 메시지 순환
    const messageInterval = setInterval(() => {
        if (!state.isGenerating) {
            clearInterval(messageInterval);
            return;
        }
        
        state.currentLoadingStep = (state.currentLoadingStep + 1) % CONFIG.LOADING_MESSAGES.length;
        updateLoadingText(CONFIG.LOADING_MESSAGES[state.currentLoadingStep]);
    }, 2000);
    
    // 진행률 애니메이션
    const progressInterval = setInterval(() => {
        if (!state.isGenerating) {
            clearInterval(progressInterval);
            return;
        }
        
        const currentProgress = parseInt(elements.progressBar?.style.width || '0');
        const targetProgress = Math.min(currentProgress + Math.random() * 10, 90);
        updateLoadingProgress(targetProgress);
    }, 1000);
}

function stopLoadingAnimation() {
    updateLoadingProgress(100);
    
    setTimeout(() => {
        if (elements.progressBar) {
            elements.progressBar.style.width = '0%';
        }
    }, 500);
}

function updateLoadingText(text) {
    if (elements.loadingText) {
        elements.loadingText.textContent = text;
    }
}

function updateLoadingProgress(percentage) {
    if (elements.progressBar) {
        elements.progressBar.style.width = `${Math.max(0, Math.min(100, percentage))}%`;
    }
}

// ==================== 결과 표시 ====================
function displayResults(data) {
    if (elements.lyricsOutput) {
        elements.lyricsOutput.textContent = data.lyrics;
    }
    if (elements.styleOutput) {
        elements.styleOutput.textContent = data.style;
    }
    if (elements.sunoOutput) {
        elements.sunoOutput.textContent = data.sunoFormat;
    }
}

function showResult() {
    if (elements.resultSection) {
        elements.resultSection.style.display = 'block';
        
        setTimeout(() => {
            elements.resultSection.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start' 
            });
        }, 100);
    }
}

function hideResult() {
    if (elements.resultSection) {
        elements.resultSection.style.display = 'none';
    }
}

// ==================== 탭 시스템 ====================
function setupTabSystem() {
    elements.tabBtns?.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            switchTab(tabName);
        });
    });
}

function switchTab(tabName) {
    // 모든 탭 버튼과 패널 비활성화
    elements.tabBtns?.forEach(btn => btn.classList.remove('active'));
    elements.tabPanes?.forEach(pane => pane.classList.remove('active'));
    
    // 선택된 탭 활성화
    const activeBtn = document.querySelector(`[data-tab="${tabName}"]`);
    const activePane = document.getElementById(`${tabName}Tab`);
    
    if (activeBtn) activeBtn.classList.add('active');
    if (activePane) activePane.classList.add('active');
}

// ==================== 복사 기능 ====================
async function copyToClipboard(type) {
    let content = '';
    let label = '';
    
    switch (type) {
        case 'lyrics':
            content = elements.lyricsOutput?.textContent || '';
            label = '가사';
            break;
        case 'style':
            content = elements.styleOutput?.textContent || '';
            label = '스타일';
            break;
        case 'suno':
            content = elements.sunoOutput?.textContent || '';
            label = 'SUNO 포맷';
            break;
        default:
            return;
    }
    
    if (!content.trim()) {
        showToast('복사할 내용이 없습니다.', 'error');
        return;
    }
    
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(content);
        } else {
            fallbackCopyToClipboard(content);
        }
        
        showToast(`${label}가 클립보드에 복사되었습니다! 📋`, 'success');
        
    } catch (error) {
        console.error('복사 실패:', error);
        showToast('복사에 실패했습니다. 수동으로 복사해주세요.', 'error');
    }
}

function fallbackCopyToClipboard(text) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;';
    
    document.body.appendChild(textArea);
    textArea.select();
    
    try {
        document.execCommand('copy');
    } catch (error) {
        throw new Error('복사 기능을 지원하지 않는 브라우저입니다.');
    } finally {
        document.body.removeChild(textArea);
    }
}

// ==================== 토스트 알림 ====================
function showToast(message, type = 'info') {
    if (!elements.toast) return;
    
    elements.toast.textContent = message;
    elements.toast.className = `toast ${type}`;
    elements.toast.classList.add('show');
    
    // 자동 숨김
    setTimeout(() => {
        elements.toast.classList.remove('show');
    }, type === 'error' ? 5000 : 3000);
}

// ==================== 오류 처리 ====================
function handleGenerationError(error) {
    console.error('생성 오류:', error);
    
    let message = '가사 생성 중 오류가 발생했습니다.';
    
    if (error.message.includes('API key')) {
        message = 'API 키를 확인해주세요.';
    } else if (error.message.includes('quota')) {
        message = 'API 사용량을 초과했습니다. 잠시 후 다시 시도해주세요.';
    } else if (error.message.includes('network') || error.message.includes('fetch')) {
        message = '네트워크 연결을 확인해주세요.';
    } else if (error.message.includes('safety')) {
        message = '안전 필터에 의해 차단되었습니다. 다른 주제로 시도해주세요.';
    }
    
    showToast(message, 'error');
    updateApiStatus(message, 'error');
}

function handleGlobalError(event) {
    console.error('전역 오류:', event.reason);
    showLoadingState(false);
    state.isGenerating = false;
}

function handlePageUnload(event) {
    if (state.isGenerating) {
        event.preventDefault();
        event.returnValue = '가사 생성이 진행 중입니다. 페이지를 나가시겠습니까?';
    }
}

// ==================== 유틸리티 함수 ====================
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// 디바운스된 문자 수 업데이트
const debouncedUpdateCharCount = debounce(updateCharacterCount, 300);

// 문자 수 업데이트 이벤트 재설정
if (elements.songTopic) {
    elements.songTopic.removeEventListener('input', updateCharacterCount);
    elements.songTopic.addEventListener('input', debouncedUpdateCharCount);
}

// ==================== 접근성 향상 ====================
// 키보드 네비게이션 지원
document.addEventListener('keydown', function(e) {
    // Escape 키로 로딩 취소 (추후 구현 가능)
    if (e.key === 'Escape' && state.isGenerating) {
        // 취소 로직 구현 가능
    }
    
    // Tab 키로 탭 전환
    if (e.key === 'Tab' && e.target.classList.contains('tab-btn')) {
        e.preventDefault();
        const tabs = Array.from(elements.tabBtns);
        const currentIndex = tabs.indexOf(e.target);
        const nextIndex = e.shiftKey 
            ? (currentIndex - 1 + tabs.length) % tabs.length
            : (currentIndex + 1) % tabs.length;
        
        tabs[nextIndex].click();
        tabs[nextIndex].focus();
    }
});

// ==================== 성능 최적화 ====================
// 이미지 지연 로딩 (필요시)
// Intersection Observer를 이용한 애니메이션 최적화 (필요시)

// ==================== 개발자 도구 ====================
if (process?.env?.NODE_ENV === 'development') {
    window.musicBankDebug = {
        state,
        elements,
        CONFIG,
        generateTestData: () => ({
            lyrics: '[Verse 1]\n테스트 가사입니다...\n\n[Chorus]\n후렴구입니다...',
            style: 'upbeat pop, catchy melody',
            sunoFormat: '[Style]\nupbeat pop\n\n[Lyrics]\n테스트 가사...'
        })
    };
}