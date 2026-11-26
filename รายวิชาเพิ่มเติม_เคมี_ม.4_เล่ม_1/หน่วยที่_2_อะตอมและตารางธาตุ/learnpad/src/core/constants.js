/**
 * LearnPad Constants Module
 * Centralized configuration and constants following copilot-instructions.md
 * All magic numbers, timeouts, and configuration values should be defined here
 */

(function(window) {
    'use strict';

    /**
     * LearnPad Constants Configuration
     */
    const LearnpadConstants = {
        // ===== DOM Selectors =====
        SELECTORS: {
            PRESENTATION_CONTAINER: '.presentation-container', // Main presentation area (full size)
            PLAYER_VIEW: '#playerView',
            FRONT_LAYERS: '#frontLayers',
            SLIDE_ACTIVE: '.slide.active, [class*="slide"][class*="active"]',
            SLIDE_INDICATOR: '.slide-indicator',
            SLIDE_TITLE_CONTAINER: '.slide-item-view__title-container .slide-item-view__title',
            NAVIGATION_LABEL: '.navigation-controls__label', // e.g., "2 of 56"
        },

        // ===== Storage Keys =====
        STORAGE: {
            WHITEBOARD_KEY: 'learnpad_smartppt',
            WHITEBOARD_INACTIVE_KEY: 'learnpad_smartppt_inactive',
            USER_PREFERENCES_KEY: 'learnpad_smartppt_user_preferences',
            DISCLAIMER_CONSENT_KEY: 'learnpad_smartppt_disclaimer_consent', // Task #5: Consent storage
        },

        // ===== Board Configuration =====
        BOARD: {
            PIN_SIZE_PERCENTAGE: 2.2, // % of container width (reduced for smaller icon size)
            DEFAULT_POSITION: { x: 10, y: 10 }, // percentage
            Z_INDEX: 100,
            DRAG_THRESHOLD: 8, // pixels before drag starts (matches @dnd-kit activationConstraint)
        },

        // ===== UI Configuration =====
        UI: {
            BUTTON_ICON_PATH: './learnpad/images/assets-board.svg',
            BOARD_ICON_PATH: './learnpad/images/assets-board-red.svg',
            PLUS_ICON_PATH: './learnpad/images/assets-plus-black.svg',
            IMPORT_ICON_PATH: './learnpad/images/assets-import-whiteboard.svg',
            CONTENTS_ICON_PATH: './learnpad/images/assets-contents.svg',
            CLOSE_ICON_PATH: './learnpad/images/close.svg',
            
            MENU_WIDTH: 180, // pixels
            MENU_GAP: 8, // pixels from button
            
            NOTIFICATION_DURATION: 3000, // milliseconds
            ANIMATION_DELAY: 10, // milliseconds
            ANIMATION_DURATION: 200, // milliseconds
        },

        // ===== Timing Configuration =====
        TIMING: {
            PLAYER_READY_CHECK_INTERVAL: 200, // milliseconds
            PLAYER_READY_MAX_ATTEMPTS: 50,
            SLIDE_CHANGE_CHECK_INTERVAL: 500, // milliseconds
            DRAG_END_RESET_DELAY: 16, // 1 frame (requestAnimationFrame)
        },

        // ===== Whiteboard Configuration =====
        WHITEBOARD: {
            DEFAULT_TOOL: 'pen',
            DEFAULT_COLOR: '#ED1C24',
            DEFAULT_LINE_WIDTH: 3,
            DEFAULT_ALPHA: 1.0, // Default opacity: 100% (range: 0.0 - 1.0)
            PEN_STROKE_MULTIPLIER: 1.5, // Multiply pen stroke for better visibility
            MAX_PAGES_PER_BOARD: 100, // Maximum pages per board (business rule)
            
            TOOLS: {
                PEN: 'pen',
                MARKER: 'marker',
                ERASER: 'eraser',
                TEXT: 'text',
            },
            
            COLORS: {
                BLACK: '#000000',
                RED: '#ED1C24',
                BLUE: '#0066CC',
                GREEN: '#00AA00',
                YELLOW: '#FFCC00',
            },
            
            // Color palette for color picker (matching FloatingColorPanel.tsx)
            PALETTE: [
                '#ED1C24', // Red (default)
                '#F99D34', // Orange
                '#FFDD33', // Yellow
                '#6FCF97', // Green
                '#5993E4', // Blue
                '#2E2F38', // Dark gray/black
                '#FFFFFF', // White
            ],
            
            LINE_WIDTHS: {
                THIN: 2,
                MEDIUM: 4,
                THICK: 8,
            },
        },

        // ===== Feature Flags =====
        FEATURES: {
            ENABLE_EXPORT: false, // Future feature
            ENABLE_IMPORT: true, // Import LearnPad from local/cloud
            ENABLE_DISCLAIMER: false, // Future feature
            ENABLE_KEYBOARD_SHORTCUTS: true,
            ENABLE_TOUCH_SUPPORT: true,
        },

        // ===== Events =====
        EVENTS: {
            // Custom events dispatched by LearnPad
            OPEN_WHITEBOARD: 'learnpad:openWhiteboard',
            CLOSE_WHITEBOARD: 'learnpad:closeWhiteboard',
            BOARD_CREATED: 'learnpad:boardCreated',
            BOARD_REMOVED: 'learnpad:boardRemoved',
            BOARD_MOVED: 'learnpad:boardMoved',
            SLIDE_CHANGED: 'learnpad:slideChanged',
            
            // Storage events
            BOARD_CREATED_INTERNAL: 'boardCreated',
            BOARD_REMOVED_INTERNAL: 'boardRemoved',
            BOARD_MOVED_INTERNAL: 'boardMoved',
            WHITEBOARD_STATE_CHANGED: 'whiteboardStateChanged',
        },

        // ===== CSS Classes =====
        CSS_CLASSES: {
            LEARNPAD_BUTTON: 'learnpad-button',
            LEARNPAD_BUTTON_ACTIVE: 'active',
            POPOVER_MENU: 'learnpad-popover-menu',
            POPOVER_MENU_SHOW: 'show',
            MENU_ITEM: 'learnpad-menu-item',
            CREATION_OVERLAY: 'learnpad-creation-overlay',
            BOARD_PIN: 'learnpad-pin draggable-handle board-pin',
            TOOLTIP: 'learnpad-tooltip',
            NOTIFICATION: 'learnpad-notification',
            MODAL: 'learnpad-add-modal',
            WHITEBOARD_OVERLAY: 'learnpad-whiteboard-overlay',
        },

        // ===== Version Info =====
        VERSION: '1.0.0',
        BUILD_DATE: '2024-12-24',

        // ===== Error Messages =====
        ERRORS: {
            MODULES_NOT_LOADED: 'Learnpad modules not loaded',
            PLAYER_NOT_READY: 'Player not ready after maximum attempts',
            NO_CURRENT_PAGE: 'No current page set',
            INVALID_DATA_FORMAT: 'Invalid data format',
            EXPORT_FAILED: 'Failed to export data',
            IMPORT_FAILED: 'Failed to import data',
        },

        // ===== Success Messages (Thai) =====
        MESSAGES: {
            BOARD_CREATED: 'สร้าง LearnPad สำเร็จ!',
            BOARD_DELETED: 'ลบ LearnPad สำเร็จ!',
            DATA_IMPORTED: 'นำเข้าข้อมูลสำเร็จ!',
            DATA_EXPORTED: 'ส่งออกข้อมูลสำเร็จ!',
            NO_BOARDS: 'ยังไม่มี LearnPad ที่สร้างไว้',
            CLICK_TO_PLACE: 'คลิกเพื่อวาง Board',
            ENTER_BOARD_NAME: 'กรุณากรอกชื่อ LearnPad',
            FEATURE_IN_DEVELOPMENT: 'กำลังพัฒนาฟีเจอร์นี้...',
        },

        // ===== Device Detection =====
        DEVICE: {
            IS_TOUCH: 'ontouchstart' in window,
            IS_MOBILE: /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent),
        },

        // ===== Utility Functions =====
        UTILS: {
            /**
             * Generate unique board ID
             * @returns {string}
             */
            generateBoardId: function() {
                return 'board_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            },

            /**
             * Generate UUID (RFC4122 version 4)
             * @returns {string}
             */
            generateUUID: function() {
                return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                    const r = Math.random() * 16 | 0;
                    const v = c === 'x' ? r : (r & 0x3 | 0x8);
                    return v.toString(16);
                });
            },

            /**
             * Get slide key from slide number
             * @param {number} slideNumber
             * @returns {string}
             */
            getSlideKey: function(slideNumber) {
                return 'slide' + slideNumber;
            },

            /**
             * Parse slide number from key
             * @param {string} slideKey
             * @returns {number}
             */
            parseSlideNumber: function(slideKey) {
                const match = slideKey.match(/slide(\d+)/);
                return match ? parseInt(match[1]) : -1;
            },

            /**
             * Deep clone object (simple implementation)
             * @param {*} obj
             * @returns {*}
             */
            deepClone: function(obj) {
                return JSON.parse(JSON.stringify(obj));
            },
        },
    };

    // Freeze constants to prevent modification
    Object.freeze(LearnpadConstants.SELECTORS);
    Object.freeze(LearnpadConstants.STORAGE);
    Object.freeze(LearnpadConstants.BOARD);
    Object.freeze(LearnpadConstants.UI);
    Object.freeze(LearnpadConstants.TIMING);
    Object.freeze(LearnpadConstants.WHITEBOARD);
    Object.freeze(LearnpadConstants.WHITEBOARD.TOOLS);
    Object.freeze(LearnpadConstants.WHITEBOARD.COLORS);
    Object.freeze(LearnpadConstants.WHITEBOARD.PALETTE);
    Object.freeze(LearnpadConstants.WHITEBOARD.LINE_WIDTHS);
    Object.freeze(LearnpadConstants.FEATURES);
    Object.freeze(LearnpadConstants.EVENTS);
    Object.freeze(LearnpadConstants.CSS_CLASSES);
    Object.freeze(LearnpadConstants.ERRORS);
    Object.freeze(LearnpadConstants.MESSAGES);
    Object.freeze(LearnpadConstants.DEVICE);
    Object.freeze(LearnpadConstants);

    // Export to global window object
    window.LearnpadConstants = LearnpadConstants;

    // Log initialization
})(window);
