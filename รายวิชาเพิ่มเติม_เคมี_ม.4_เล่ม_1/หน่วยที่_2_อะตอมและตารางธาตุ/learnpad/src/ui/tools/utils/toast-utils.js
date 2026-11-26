/**
 * Toast Notification Utilities
 * Handles temporary success/error/warning messages
 */

window.LearnpadToastUtils = {
    showToast(message, type = 'success') {
        // Remove existing toast if any
        const existingToast = document.querySelector('.learnpad-toast');
        if (existingToast) {
            existingToast.remove();
        }
        
        // Icon colors and symbols
        const iconConfig = {
            success: { color: '#22C55E', symbol: '✔' },
            error: { color: '#E63946', symbol: '✕' },
            warning: { color: '#FFA940', symbol: '⚠' }
        };
        const config = iconConfig[type] || iconConfig.success;
        
        // Create toast
        const toast = document.createElement('div');
        toast.className = 'learnpad-toast';
        toast.style.cssText = `
            position: fixed;
            top: 5%;
            left: 50%;
            transform: translateX(-50%);
            background: white;
            color: #2E2F38;
            padding: 12px 20px;
            max-width: fit-content;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 500;
            z-index: 2147483647;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
            animation: learnpad-toast-fadein 0.3s ease-out;
            display: flex;
            align-items: center;
            gap: 12px;
        `;
        
        // Create icon
        const icon = document.createElement('div');
        icon.style.cssText = `
            width: 24px;
            height: 24px;
            border-radius: 50%;
            background: ${config.color};
            color: white;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            font-weight: bold;
            flex-shrink: 0;
        `;
        icon.textContent = config.symbol;
        
        // Create message text
        const messageText = document.createElement('span');
        messageText.textContent = message;
        messageText.style.flex = '1';
        
        toast.appendChild(icon);
        toast.appendChild(messageText);
        
        // Add animation styles if not exists
        if (!document.querySelector('#learnpad-toast-styles')) {
            const style = document.createElement('style');
            style.id = 'learnpad-toast-styles';
            style.textContent = `
                @keyframes learnpad-toast-fadein {
                    from {
                        opacity: 0;
                        transform: translateX(-50%) translateY(-10px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(-50%) translateY(0);
                    }
                }
                @keyframes learnpad-toast-fadeout {
                    from {
                        opacity: 1;
                        transform: translateX(-50%) translateY(0);
                    }
                    to {
                        opacity: 0;
                        transform: translateX(-50%) translateY(-10px);
                    }
                }
            `;
            document.head.appendChild(style);
        }
        
        document.body.appendChild(toast);
        
        // Auto remove after 3 seconds
        setTimeout(() => {
            toast.style.animation = 'learnpad-toast-fadeout 0.3s ease-out';
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 3000);
    }
};
