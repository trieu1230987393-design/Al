// ==UserScript==
// @name         Chess Bot (Safari iOS Optimized)
// @namespace    http://tampermonkey.net/
// @version      3.0
// @description  Gợi ý nước đi trên Chess.com (Tối ưu cho Safari iOS)
// @match        https://www.chess.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    // 1. Tạo bảng hiển thị gợi ý (Overlay UI)
    const ui = document.createElement('div');
    ui.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 20px;
        background: rgba(0, 0, 0, 0.85);
        color: #00ff00;
        padding: 12px 20px;
        border-radius: 8px;
        z-index: 99999;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        font-size: 16px;
        font-weight: bold;
        pointer-events: none;
        box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        transition: all 0.3s ease;
    `;
    ui.innerText = '🤖 ChessBot: Đang khởi động...';
    document.body.appendChild(ui);

    let stockfish = null;
    let currentFen = "";
    let isThinking = false;

    // 2. Hàm khởi tạo Stockfish (Dùng Fetch + Blob để tránh lỗi CORS trên iOS)
    async function initStockfish() {
        try {
            ui.innerText = '🤖 Đang tải Engine...';
            // Tải file engine từ CDN
            const response = await fetch('https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js');
            const scriptText = await response.text();
            
            // Tạo Blob và URL cho Web Worker
            const blob = new Blob([scriptText], { type: 'application/javascript' });
            const workerUrl = URL.createObjectURL(blob);
            
            stockfish = new Worker(workerUrl);

            // Lắng nghe kết quả từ Engine
            stockfish.onmessage = function (event) {
                const msg = event.data;
                if (typeof msg === 'string' && msg.startsWith('bestmove')) {
                    const bestMove = msg.split(' ')[1];
                    if (bestMove && bestMove !== '(none)') {
                        ui.innerText = `💡 Gợi ý: ${bestMove}`;
                        ui.style.color = '#00ff00'; // Màu xanh lá
                    } else {
                        ui.innerText = `💡 Hết nước đi!`;
                        ui.style.color = '#ff9900'; // Màu cam
                    }
                    isThinking = false;
                }
            };

            // Khởi động UCI
            stockfish.postMessage('uci');
            ui.innerText = '🤖 ChessBot: Sẵn sàng!';
            ui.style.color = '#ffffff'; // Màu trắng
            
        } catch (error) {
            console.error("[ChessBot] Lỗi tải Engine:", error);
            ui.innerText = '❌ Lỗi tải Engine!';
            ui.style.color = '#ff0000'; // Màu đỏ
        }
    }

    // 3. Lấy FEN từ bàn cờ Chess.com
    function getFen() {
        // Chess.com sử dụng thẻ wc-chess-board
        const board = document.querySelector('wc-chess-board');
        if (board && board.game && typeof board.game.getFEN === 'function') {
            return board.game.getFEN();
        }
        return null;
    }

    // 4. Gửi FEN cho Stockfish tính toán
    function analyze(fen) {
        if (!stockfish || isThinking || !fen) return;
        if (fen === currentFen) return; // Bỏ qua nếu chưa có nước đi mới

        currentFen = fen;
        isThinking = true;
        
        ui.innerText = '⏳ Đang tính toán...';
        ui.style.color = '#ffff00'; // Màu vàng

        // Cài đặt độ khó (20 là cao nhất)
        stockfish.postMessage('setoption name Skill Level value 20');
        // Cài đặt trạng thái bàn cờ
        stockfish.postMessage(`position fen ${fen}`);
        // Yêu cầu engine tính toán (Depth 15 là mức cân bằng giữa tốc độ và độ chính xác trên đt)
        stockfish.postMessage('go depth 15'); 
    }

    // 5. Theo dõi sự thay đổi của bàn cờ
    function startObserver() {
        const board = document.querySelector('wc-chess-board');
        if (!board) {
            ui.innerText = '⚠️ Không tìm thấy bàn cờ!';
            ui.style.color = '#ff9900';
            return;
        }

        // Theo dõi mọi thay đổi trên bàn cờ (DOM tree)
        const observer = new MutationObserver(() => {
            const fen = getFen();
            if (fen) {
                analyze(fen);
            }
        });

        observer.observe(board, { 
            attributes: true, 
            childList: true, 
            subtree: true 
        });

        // Phân tích ngay lần đầu tiên khi ván đấu bắt đầu
        const initialFen = getFen();
        if (initialFen) {
            analyze(initialFen);
        }
    }

    // 6. Khởi chạy
    window.addEventListener('load', () => {
        initStockfish();
        // Đợi 2 giây để DOM của Chess.com tải xong hoàn toàn
        setTimeout(startObserver, 2000);
    });

})();
