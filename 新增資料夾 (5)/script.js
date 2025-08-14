class GuessImageGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.currentQuestion = 0;
        this.score = 0;
        this.revealedPercentage = 0;
        this.gameStarted = false;
        this.questionAnswered = false;
        
        this.images = [];
        this.originalImageData = null;
        this.revealedPixels = new Set();
        
        this.initializeElements();
        this.bindEvents();
        this.checkFiles();
    }
    
    initializeElements() {
        this.elements = {
            startBtn: document.getElementById('startBtn'),
            correctBtn: document.getElementById('correctBtn'),
            wrongBtn: document.getElementById('wrongBtn'),
            nextBtn: document.getElementById('nextBtn'),
            restartBtn: document.getElementById('restartBtn'),
            answerInput: document.getElementById('answerInput'),
            score: document.getElementById('score'),
            currentQuestion: document.getElementById('currentQuestion'),
            revealedPercent: document.getElementById('revealedPercent'),
            progressFill: document.getElementById('progressFill'),
            gameOver: document.getElementById('gameOver'),
            finalScore: document.getElementById('finalScore')
        };
    }
    
    bindEvents() {
        this.elements.startBtn.addEventListener('click', () => this.startGame());
        this.elements.correctBtn.addEventListener('click', () => this.handleAnswer(true));
        this.elements.wrongBtn.addEventListener('click', () => this.handleAnswer(false));
        this.elements.nextBtn.addEventListener('click', () => this.nextQuestion());
        this.elements.restartBtn.addEventListener('click', () => this.restartGame());
        
        this.elements.answerInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.elements.correctBtn.focus();
            }
        });
    }
    
    showError(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.innerHTML = `
            <strong>錯誤：</strong>${message}<br>
            <small>請確認：</small><br>
            <small>1. 圖片文件 題目1.png ~ 題目16.png 是否在同一資料夾中</small><br>
            <small>2. 是否使用本地伺服器開啟（推薦使用 Live Server 插件）</small>
        `;
        
        const container = document.querySelector('.container');
        container.insertBefore(errorDiv, container.firstChild);
    }
    
    async checkFiles() {
        // 先嘗試載入幾張測試圖片
        const testImages = ['題目1.png', '題目2.png', '題目3.png'];
        let loadedCount = 0;
        
        for (const imageName of testImages) {
            try {
                await this.loadImage(imageName);
                loadedCount++;
            } catch (error) {
                console.warn(`無法載入 ${imageName}`);
            }
        }
        
        if (loadedCount === 0) {
            this.showError('找不到任何圖片文件');
            this.elements.startBtn.textContent = '請檢查圖片文件';
            this.elements.startBtn.disabled = true;
        } else {
            // 如果測試成功，載入所有圖片
            this.preloadImages();
        }
    }
    
    async preloadImages() {
        this.elements.startBtn.textContent = '載入中...';
        this.elements.startBtn.disabled = true;
        
        for (let i = 1; i <= 27; i++) {
            try {
                const img = await this.loadImage(`題目${i}.png`);
                this.images.push(img);
                this.elements.startBtn.textContent = `載入中... (${this.images.length}/27)`;
            } catch (error) {
                console.warn(`無法載入題目${i}.png`);
            }
        }
        
        if (this.images.length > 0) {
            this.elements.startBtn.disabled = false;
            this.elements.startBtn.textContent = `開始遊戲 (已載入 ${this.images.length} 題)`;
        } else {
            this.showError('無法載入任何圖片文件');
            this.elements.startBtn.textContent = '無法開始遊戲';
        }
    }
    
    loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to load ${src}`));
            img.src = src;
        });
    }
    
    startGame() {
        if (this.images.length === 0) {
            alert('沒有可用的圖片！');
            return;
        }
        
        this.gameStarted = true;
        this.currentQuestion = 0;
        this.score = 0;
        this.updateUI();
        this.loadCurrentQuestion();
        
        this.elements.startBtn.style.display = 'none';
        this.elements.gameOver.style.display = 'none';
        this.elements.answerInput.disabled = false;
        this.enableGameButtons();
    }
    
    loadCurrentQuestion() {
        if (this.currentQuestion >= this.images.length) {
            this.endGame();
            return;
        }
        
        const img = this.images[this.currentQuestion];
        
        // 設置canvas尺寸
        this.canvas.width = Math.min(img.width, 600);
        this.canvas.height = (img.height * this.canvas.width) / img.width;
        
        // 繪製原圖
        this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
        
        // 保存原始圖像數據
        this.originalImageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        
        // 創建剪影效果
        this.createSilhouette();
        
        // 重置狀態
        this.revealedPixels.clear();
        this.revealedPercentage = 0;
        this.questionAnswered = false;
        this.updateUI();
        this.elements.answerInput.value = '';
        this.elements.nextBtn.style.display = 'none';
        this.enableGameButtons();
    }
    
    createSilhouette() {
        const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            // 檢查像素是否透明
            if (data[i + 3] > 0) { // alpha > 0
                // 將非透明像素變為黑色
                data[i] = 0;     // R
                data[i + 1] = 0; // G
                data[i + 2] = 0; // B
                // 保持原始alpha值
            }
        }
        
        this.ctx.putImageData(imageData, 0, 0);
    }
    
    handleAnswer(isCorrect) {
        if (this.questionAnswered) return;
        
        this.questionAnswered = true;
        this.disableGameButtons();
        
        if (isCorrect) {
            this.score += Math.max(100 - this.revealedPercentage, 10);
            this.revealFullImage();
            this.showResult('正確！', '#4CAF50');
        } else {
            this.revealRandomArea();
            this.showResult('錯誤！再試試看', '#f44336');
        }
        
        this.updateUI();
        
        if (isCorrect || this.revealedPercentage >= 90) {
            setTimeout(() => {
                this.elements.nextBtn.style.display = 'inline-block';
            }, 1500);
        } else {
            setTimeout(() => {
                this.enableGameButtons();
                this.questionAnswered = false;
            }, 1500);
        }
    }
    
    revealFullImage() {
        this.ctx.putImageData(this.originalImageData, 0, 0);
        this.revealedPercentage = 100;
    }
    
    revealRandomArea() {
        const totalPixels = this.canvas.width * this.canvas.height;
        const pixelsToReveal = Math.floor(totalPixels * 0.03); // 3%
        
        // 計算連續區域的大小（正方形或矩形）
        const areaSize = Math.sqrt(pixelsToReveal);
        const width = Math.floor(areaSize);
        const height = Math.floor(pixelsToReveal / width);
        
        // 隨機選擇起始位置
        const startX = Math.floor(Math.random() * (this.canvas.width - width));
        const startY = Math.floor(Math.random() * (this.canvas.height - height));
        
        const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        const originalData = this.originalImageData.data;
        const currentData = imageData.data;
        
        // 公布連續的矩形區域
        for (let y = startY; y < startY + height && y < this.canvas.height; y++) {
            for (let x = startX; x < startX + width && x < this.canvas.width; x++) {
                const pixelIndex = y * this.canvas.width + x;
                
                if (!this.revealedPixels.has(pixelIndex)) {
                    this.revealedPixels.add(pixelIndex);
                    
                    const dataIndex = pixelIndex * 4;
                    currentData[dataIndex] = originalData[dataIndex];         // R
                    currentData[dataIndex + 1] = originalData[dataIndex + 1]; // G
                    currentData[dataIndex + 2] = originalData[dataIndex + 2]; // B
                    currentData[dataIndex + 3] = originalData[dataIndex + 3]; // A
                }
            }
        }
        
        this.ctx.putImageData(imageData, 0, 0);
        this.revealedPercentage = Math.min((this.revealedPixels.size / totalPixels) * 100, 100);
    }
    
    showResult(message, color) {
        const resultDiv = document.createElement('div');
        resultDiv.textContent = message;
        resultDiv.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: ${color};
            color: white;
            padding: 20px 40px;
            border-radius: 10px;
            font-size: 1.5em;
            font-weight: bold;
            z-index: 1000;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        `;
        
        document.body.appendChild(resultDiv);
        
        setTimeout(() => {
            document.body.removeChild(resultDiv);
        }, 1500);
    }
    
    nextQuestion() {
        this.currentQuestion++;
        this.loadCurrentQuestion();
    }
    
    endGame() {
        this.elements.finalScore.textContent = this.score;
        this.elements.gameOver.style.display = 'block';
        this.disableGameButtons();
    }
    
    restartGame() {
        this.gameStarted = false;
        this.currentQuestion = 0;
        this.score = 0;
        this.revealedPercentage = 0;
        this.revealedPixels.clear();
        
        this.elements.startBtn.style.display = 'inline-block';
        this.elements.startBtn.textContent = `開始遊戲 (已載入 ${this.images.length} 題)`;
        this.elements.gameOver.style.display = 'none';
        this.elements.nextBtn.style.display = 'none';
        this.elements.answerInput.disabled = true;
        this.elements.answerInput.value = '';
        
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.updateUI();
        this.disableGameButtons();
    }
    
    updateUI() {
        this.elements.score.textContent = this.score;
        this.elements.currentQuestion.textContent = this.currentQuestion + 1;
        this.elements.revealedPercent.textContent = Math.round(this.revealedPercentage);
        this.elements.progressFill.style.width = `${this.revealedPercentage}%`;
    }
    
    enableGameButtons() {
        this.elements.correctBtn.disabled = false;
        this.elements.wrongBtn.disabled = false;
    }
    
    disableGameButtons() {
        this.elements.correctBtn.disabled = true;
        this.elements.wrongBtn.disabled = true;
    }
}

// 初始化遊戲
document.addEventListener('DOMContentLoaded', () => {
    new GuessImageGame();
    
    // 確保右側影片靜音播放
    const video = document.querySelector('.video-sidebar video');
    if (video) {
        video.muted = true;
        video.play();
    }
    
    // 右上角影片有聲音播放
    const cornerVideo = document.querySelector('.corner-video-right video');
    if (cornerVideo) {
        cornerVideo.muted = false;
        cornerVideo.volume = 1.0; // 確保音量最大
        
        // 嘗試播放
        const playPromise = cornerVideo.play();
        if (playPromise !== undefined) {
            playPromise.then(() => {
                console.log('右上角影片播放成功');
            }).catch((error) => {
                console.log('自動播放失敗，嘗試用戶互動後播放');
                // 添加點擊事件來啟動聲音
                document.addEventListener('click', () => {
                    cornerVideo.muted = false;
                    cornerVideo.play();
                }, { once: true });
            });
        }
    }
});
