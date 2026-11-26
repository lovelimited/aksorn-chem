/**
 * LearnPad Export (Save/Save As) UI Manager
 * Manages Save and Save As modals with channel selection
 * 
 * Based on aksorn-tool ExportFileWhiteboard.tsx
 * Converted to Vanilla JS with event-driven architecture
 * 
 * Features:
 * - Save/Save As modal with channel selection (Local, Google Drive, OneDrive)
 * - OAuth integration for cloud providers
 * - Progress tracking (type = 'upload')
 * - Account switching
 */

(function() {
    'use strict';

    const ICON_PC = './learnpad/images/assets-this-pc.svg';
    const ICON_GDRIVE = './learnpad/images/assets-google-drive.svg';
    const ICON_ONEDRIVE = './learnpad/images/assets-one-drive.svg';
    const ICON_PROFILE_PLACEHOLDER = './learnpad/images/assets-profile-sky.svg';

    // ===========================
    // Save Channel Types
    // ===========================
    
    const SaveChannels = {
        LOCAL: 'local',
        GDRIVE: 'gdrive',
        ONEDRIVE: 'onedrive'
    };

    // ===========================
    // LearnpadExportManager
    // ===========================
    
    class LearnpadExportManager {
        constructor(storage, whiteboardManager) {
            this.storage = storage || window.learnpadStorage;
            this.whiteboardManager = whiteboardManager;
            this.fileIO = window.LearnpadFileIO;
            this.auth = window.LearnpadAuth;
            
            this.saveModal = null;
            this.selectedChannel = null;
            this.fileName = '';
            this.isSaving = false;
            this.googleProfile = null;
            this.oneDriveProfile = null;
            this.savingProgressOverlay = null;
            
            this.setupEventListeners();
        }

        // ===========================
        // Language Management
        // ===========================
        
        getLabels() {
            // CRITICAL: Read from whiteboard language (switchable), not system language
            // Use injected whiteboardManager first, then fallback to global
            const whiteboardManager = this.whiteboardManager || window.learnpadWhiteboard;
            const lang = whiteboardManager?.currentLanguage || window.LearnpadAuth?.getLanguage?.() || 'th';
            return window.LearnpadLabels.getLabels(lang);
        }

        // ===========================
        // Event Listeners
        // ===========================
        
        setupEventListeners() {
            // Listen for OAuth token received
            window.addEventListener('oauth:google:tokenReceived', () => {
                this.refreshGoogleProfile();
            });

            window.addEventListener('oauth:onedrive:tokenReceived', () => {
                this.refreshOneDriveProfile();
            });

            // Listen for token expiration
            window.addEventListener('learnpad:token:expired', (e) => {
                const provider = e.detail?.provider;
                if (provider === 'google') {
                    this.handleGoogleTokenExpired();
                } else if (provider === 'onedrive') {
                    this.handleOneDriveTokenExpired();
                }
            });
        }

        // ===========================
        // Profile Management
        // ===========================
        
        async refreshGoogleProfile() {
            if (!this.auth?.google?.isLoggedIn()) {
                this.googleProfile = null;
                return;
            }

            try {
                this.googleProfile = await this.auth.google.fetchProfile();
                this.updateProfileDisplay();
                this.updateSaveButtonState(); // Enable save button after login
            } catch (err) {
                console.error('[LearnPad Export] Failed to fetch Google profile:', err);
            }
        }

        async refreshOneDriveProfile() {
            if (!this.auth?.onedrive?.isLoggedIn()) {
                this.oneDriveProfile = null;
                return;
            }

            try {
                this.oneDriveProfile = await this.auth.onedrive.fetchProfile();
                this.updateProfileDisplay();
                this.updateSaveButtonState();
            } catch (err) {
                console.error('[LearnPad Export] Failed to fetch OneDrive profile:', err);
            }
        }

        updateProfileDisplay() {
            if (!this.saveModal) return;

            const container = this.saveModal.querySelector('.learnpad-save-profile');
            const warningDiv = this.saveModal.querySelector('.learnpad-save-cloud-warning');
            
            if (!container) return;

            const isCloudChannel = this.selectedChannel === SaveChannels.GDRIVE || this.selectedChannel === SaveChannels.ONEDRIVE;
            
            // Show/hide cloud storage warning
            if (warningDiv) {
                warningDiv.style.display = isCloudChannel ? 'block' : 'none';
            }

            // Update profile or login button based on selected channel
            if (this.selectedChannel === SaveChannels.GDRIVE) {
                if (this.googleProfile) {
                    this.renderProfile(container, this.googleProfile, 'google');
                } else {
                    this.showLoginButton(container, 'google');
                }
            } else if (this.selectedChannel === SaveChannels.ONEDRIVE) {
                if (this.oneDriveProfile) {
                    this.renderProfile(container, this.oneDriveProfile, 'onedrive');
                } else {
                    this.showLoginButton(container, 'onedrive');
                }
            } else {
                container.innerHTML = '';
            }
        }

        renderProfile(container, profile, provider) {
            const labels = this.getLabels();
            const isGoogle = provider === 'google';
            
            // CRITICAL: Use base64 encoded images first (Aksorn Tool pattern)
            // Google: pictureDataUrl → picture
            // OneDrive: photoDataUrl → photo
            const picture = isGoogle 
                ? (profile?.pictureDataUrl || profile?.picture)
                : (profile?.photoDataUrl || profile?.photo || profile?.avatar);
            
            const name = isGoogle
                ? profile?.name
                : profile?.displayName || profile?.userPrincipalName;

            const email = isGoogle
                ? profile?.email
                : profile?.mail || profile?.userPrincipalName;

            container.innerHTML = `
                <div style="margin-bottom: 12px;">
                    <button
                        class="learnpad-save-profile-switch"
                        data-provider="${provider}"
                        style="
                            width: 100%;
                            height: 40px;
                            border-radius: 20px;
                            border: 1px solid #0099DB;
                            background: #FFFFFF;
                            display: flex;
                            align-items: center;
                            justify-content: space-between;
                            padding: 0 12px;
                            cursor: pointer;
                            gap: 12px;
                        "
                    >
                        <span style="display: flex; align-items: center; gap: 10px;">
                            <img
                                src="${picture || ICON_PROFILE_PLACEHOLDER}"
                                alt="profile"
                                style="
                                    width: 28px;
                                    height: 28px;
                                    border-radius: 50%;
                                    object-fit: cover;
                                "
                                onerror="this.src='${ICON_PROFILE_PLACEHOLDER}'"
                            >
                            <span style="
                                font-size: 14px;
                                font-weight: 600;
                                color: #111827;
                                max-width: 180px;
                                overflow: hidden;
                                text-overflow: ellipsis;
                                white-space: nowrap;
                            ">${name || email || 'Unknown'}</span>
                        </span>
                        <div style="
                            color: #0099DB;
                            font-size: 16px;
                            font-weight: 600;
                            display: flex;
                            align-items: center;
                            gap: 6px;
                        ">
                            <img
                                width="20"
                                height="20"
                                src="${ICON_PROFILE_PLACEHOLDER}"
                                alt="profile"
                            >
                            ${labels.switchAccountOther || 'เลือกบัญชีอื่น'}
                        </div>
                    </button>
                </div>
            `;

            // Attach event listener
            const switchBtn = container.querySelector('.learnpad-save-profile-switch');
            if (switchBtn) {
                switchBtn.addEventListener('click', () => this.handleSwitchAccount(provider));
            }
        }

        showLoginButton(container, provider) {
            const labels = this.getLabels();

            container.innerHTML = `
                <div style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px;">
                    <div style="color: #dc2626; font-size: 12px; font-weight: 600;">
                        ${labels.pleaseLogin || 'กรุณาเข้าสู่ระบบ'} ${provider === 'google' ? 'Google Drive' : 'OneDrive'}
                    </div>
                    <button class="learnpad-save-login-btn" style="
                        height: 38px;
                        border-radius: 8px;
                        border: 1px solid #D1D5DB;
                        background: #ED1C24;
                        cursor: pointer;
                        font-size: 14px;
                        font-weight: 600;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 8px;
                        color: #FBFBFB;
                        width: 100%;
                    ">
                        <img src="./learnpad/images/assets-sign-in.svg" alt="sign" style="width: 18px; height: 18px;">
                        ${labels.loginButton || 'เข้าสู่ระบบ'} ${provider === 'google' ? 'Google Drive' : 'OneDrive'}
                    </button>
                </div>
            `;

            const loginBtn = container.querySelector('.learnpad-save-login-btn');
            loginBtn.addEventListener('click', () => this.handleLogin(provider));
        }

        // ===========================
        // OAuth Handlers
        // ===========================
        
        async handleLogin(provider) {
            if (provider === 'google') {
                if (this.auth) {
                    this.auth.requestGoogleLogin();
                }
            } else if (provider === 'onedrive') {
                if (this.auth) {
                    this.auth.requestOneDriveLogin();
                }
            }
        }

        async handleSwitchAccount(provider) {
            if (provider === 'google') {
                if (this.auth) {
                    this.auth.requestGoogleSwitch();
                }
            } else if (provider === 'onedrive') {
                if (this.auth) {
                    this.auth.requestOneDriveSwitch();
                }
            }
        }

        handleGoogleTokenExpired() {
            this.googleProfile = null;
            this.updateProfileDisplay();
            this.showError('Google Drive session expired. Please login again.');
        }

        handleOneDriveTokenExpired() {
            this.oneDriveProfile = null;
            this.updateProfileDisplay();
            this.showError('OneDrive session expired. Please login again.');
        }

        // ===========================
        // Save Modal (Main Entry Point)
        // ===========================
        
        async openSaveModal(mode = 'saveAs') {
            // CRITICAL: Close existing modal first to ensure fresh language
            this.closeSaveModal();
            
            // Store mode for use in handleSave
            this.currentMode = mode;
            
            const labels = this.getLabels();
            
            // Generate default file name
            // Use bookName from disclaimer config if available, otherwise 'LearnPad'
            const disclaimerConfig = this.auth?.getDisclaimerConfig?.();
            const baseName = disclaimerConfig?.bookName || 'LearnPad';
            
            const now = new Date();
            const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const rawFileName = `${baseName}_${dateStr}`;
            
            // Sanitize immediately to remove emoji/forbidden chars from bookName
            this.fileName = this.fileIO.sanitizeFileName(rawFileName) || 'LearnPad_' + dateStr;
            
            // Sanitize immediately to remove emoji/forbidden chars from bookName
            this.fileName = this.fileIO.sanitizeFileName(rawFileName) || 'LearnPad_' + dateStr;
            
            // Sanitize immediately to remove emoji/forbidden chars from bookName
            this.fileName = this.fileIO.sanitizeFileName(rawFileName) || 'LearnPad_' + dateStr;

            // Get last export provider
            const lastProvider = this.fileIO?.getLastExportProvider() || null;

            // Refresh profiles
            await this.refreshGoogleProfile();
            await this.refreshOneDriveProfile();

            // Create modal overlay
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-modal-overlay';
            overlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 999999;
            `;

            // Create modal
            const modal = document.createElement('div');
            modal.className = 'learnpad-save-modal';
            modal.style.cssText = `
                background: white;
                border-radius: 8px;
                width: 90%;
                max-width: 500px;
                box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
                position: relative;
            `;

            modal.innerHTML = `
                <div class="learnpad-save-modal-header" style="padding: 20px 20px 0;">
                    <h2 style="margin: 0; font-size: 20px; font-weight: 600; color: #2E2F38;">
                        ${mode === 'save' ? labels.saveTitle : labels.saveAsTitle || labels.saveTitle}
                    </h2>
                    <button class="learnpad-save-modal-close" style="
                        position: absolute;
                        top: 20px;
                        right: 20px;
                        background: none;
                        border: none;
                        cursor: pointer;
                        padding: 0;
                        width: 24px;
                        height: 24px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    ">
                        <img src="./learnpad/images/close.svg" alt="close" style="width: 24px; height: 24px;">
                    </button>
                </div>

                <div class="learnpad-save-modal-body" style="padding: 20px;">
                    <!-- File Name Input -->
                    <div class="learnpad-save-filename-group" style="margin-bottom: 16px;">
                        <label style="display: block; margin-bottom: 6px; font-weight: 600; font-size: 16px; color: #2E2F38;">
                            ${labels.fileName}
                        </label>
                        <input 
                            type="text" 
                            class="learnpad-save-filename-input"
                            value="${this.fileName}"
                            placeholder="${labels.fileNamePlaceholder || 'Enter file name'}"
                            style="
                                width: 100%;
                                height: 40px;
                                padding: 0 12px;
                                border: 1px solid #D5D8DF;
                                border-radius: 10px;
                                font-size: 14px;
                                box-sizing: border-box;
                                color: #111827;
                            "
                        >
                    </div>

                    <!-- Channel Selection Dropdown -->
                    <div class="learnpad-save-channel-group" style="margin-bottom: 12px;">
                        <label style="display: block; margin-bottom: 6px; font-weight: 600; font-size: 16px; color: #2E2F38;">
                            ${labels.saveLocation}
                        </label>
                        <div style="position: relative;">
                            <button 
                                class="learnpad-save-channel-dropdown-btn"
                                type="button"
                                style="
                                    width: 100%;
                                    height: 40px;
                                    border-radius: 10px;
                                    border: 1px solid #D5D8DF;
                                    background: #fff;
                                    display: flex;
                                    align-items: center;
                                    justify-content: space-between;
                                    padding: 0 10px 0 12px;
                                    cursor: pointer;
                                    font-size: 14px;
                                    color: #111827;
                                "
                            >
                                <span class="learnpad-save-channel-selected" style="display: flex; align-items: center; gap: 8px;">
                                    <span style="color: #C7C8D1;">${labels.selectSaveLocation || 'Select save location'}</span>
                                </span>
                                <svg width="14" height="14" viewBox="0 0 24 24">
                                    <path
                                        d="M7 10l5 5 5-5"
                                        fill="none"
                                        stroke="#6B7280"
                                        stroke-width="2"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    />
                                </svg>
                            </button>
                            <!-- Dropdown menu (hidden by default) -->
                            <div class="learnpad-save-channel-dropdown-menu" style="display: none;"></div>
                        </div>
                    </div>

                    <!-- Profile Display / Login -->
                    <div class="learnpad-save-profile"></div>

                    <!-- Cloud Storage Warning -->
                    <div class="learnpad-save-cloud-warning" style="display: none; margin-bottom: 6px;">
                        <div style="
                            background: #FFFAF5;
                            color: #F99D34;
                            border-radius: 8px;
                            padding: 10px 12px;
                            font-size: 14px;
                            line-height: 1.5;
                        ">
                            ${labels.saveStorageNotice || 'การบันทึก LearnPad ลงใน Google Drive หรือ OneDrive จะใช้พื้นที่จัดเก็บของบัญชีของท่าน'}
                        </div>
                    </div>

                    <!-- Progress -->
                    <div class="learnpad-save-progress" style="display: none; margin-top: 20px;">
                        <div class="learnpad-save-progress-bar" style="
                            height: 4px;
                            background: #f0f0f0;
                            border-radius: 2px;
                            overflow: hidden;
                        ">
                            <div class="learnpad-save-progress-fill" style="
                                height: 100%;
                                background: #1890ff;
                                width: 0%;
                                transition: width 0.3s;
                            "></div>
                        </div>
                        <div class="learnpad-save-progress-text" style="
                            margin-top: 8px;
                            font-size: 12px;
                            color: #666;
                            text-align: center;
                        "></div>
                    </div>
                </div>

                <div class="learnpad-save-modal-footer" style="
                    display: flex;
                    justify-content: center;
                    gap: 10px;
                    padding: 0 20px 16px;
                ">
                    <button class="learnpad-save-cancel" style="
                        height: 40px;
                        padding: 0 24px;
                        border-radius: 10px;
                        border: 1px solid #5C5E70;
                        background: #fff;
                        color: #111827;
                        cursor: pointer;
                        font-weight: 600;
                        font-size: 14px;
                    ">${labels.cancel}</button>
                    <button class="learnpad-save-confirm" style="
                        height: 40px;
                        padding: 0 24px;
                        border-radius: 10px;
                        border: none;
                        background: #ED1C24;
                        color: #fff;
                        cursor: pointer;
                        font-weight: 700;
                        font-size: 14px;
                    ">${labels.save}</button>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            this.saveModal = modal;

            // Create and populate dropdown menu
            this.createChannelDropdown(modal, lastProvider);

            // Attach event listeners
            this.attachSaveModalListeners(overlay, modal, mode);

            // Initial profile display
            this.updateProfileDisplay();
            
            // Initial button state (disabled by default)
            this.updateSaveButtonState();
        }

        createChannelDropdown(modal, lastProvider = null) {
            const labels = this.getLabels();
            const dropdownMenu = modal.querySelector('.learnpad-save-channel-dropdown-menu');
            
            // Get auth state to check enabled channels
            const googleEnabled = this.auth?.getGoogleEnabled?.() === true;
            const microsoftEnabled = this.auth?.getMicrosoftEnabled?.() === true;
            
            const channels = [
                { key: SaveChannels.LOCAL, label: labels.saveToLocal, icon: ICON_PC, enabled: true }
            ];
            
            // Add Google Drive only if enabled
            if (googleEnabled) {
                channels.push({ key: SaveChannels.GDRIVE, label: labels.saveToGoogleDrive, icon: ICON_GDRIVE, enabled: true });
            }
            
            // Add OneDrive only if enabled
            if (microsoftEnabled) {
                channels.push({ key: SaveChannels.ONEDRIVE, label: labels.saveToOneDrive, icon: ICON_ONEDRIVE, enabled: true });
            }

            channels.forEach((ch, index) => {
                if (index > 0) {
                    const divider = document.createElement('div');
                    divider.style.cssText = `
                        height: 1px;
                        background: #F0F2F5;
                        width: 100%;
                    `;
                    dropdownMenu.appendChild(divider);
                }

                const option = document.createElement('button');
                option.type = 'button';
                option.dataset.channel = ch.key;
                option.style.cssText = `
                    width: 100%;
                    padding: 10px 12px;
                    background: transparent;
                    border: none;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    cursor: pointer;
                    color: #111827;
                    font-size: 14px;
                `;
                
                option.innerHTML = `
                    <div style="background: transparent; display: flex;">
                        <img src="${ch.icon}" alt="${ch.label}" width="18" height="18">
                    </div>
                    <span>${ch.label}</span>
                `;

                option.addEventListener('click', () => {
                    this.selectChannel(ch.key, ch.label, ch.icon);
                    this.closeDropdown();
                });

                dropdownMenu.appendChild(option);
            });

            // Select default channel from lastProvider
            if (lastProvider) {
                const providerToChannel = {
                    'local': SaveChannels.LOCAL,
                    'google-drive': SaveChannels.GDRIVE,
                    'onedrive': SaveChannels.ONEDRIVE
                };

                const defaultChannel = providerToChannel[lastProvider];
                if (defaultChannel) {
                    const defaultChannelData = channels.find(ch => ch.key === defaultChannel);
                    if (defaultChannelData) {
                        this.selectChannel(defaultChannelData.key, defaultChannelData.label, defaultChannelData.icon);
                    }
                }
            }
        }

        selectChannel(channel, label, icon) {
            this.selectedChannel = channel;
            
            // Update button display
            const selectedSpan = this.saveModal.querySelector('.learnpad-save-channel-selected');
            selectedSpan.innerHTML = `
                <img src="${icon}" alt="${label}" width="18" height="18">
                ${label}
            `;
            
            // Update profile display and warning
            this.updateProfileDisplay();
            
            // Update save button state
            this.updateSaveButtonState();
        }

        closeDropdown() {
            const dropdownMenu = this.saveModal.querySelector('.learnpad-save-channel-dropdown-menu');
            if (dropdownMenu) {
                dropdownMenu.style.display = 'none';
            }
        }

        attachSaveModalListeners(overlay, modal, mode) {
            const closeBtn = modal.querySelector('.learnpad-save-modal-close');
            const cancelBtn = modal.querySelector('.learnpad-save-cancel');
            const confirmBtn = modal.querySelector('.learnpad-save-confirm');
            const fileNameInput = modal.querySelector('.learnpad-save-filename-input');
            const dropdownBtn = modal.querySelector('.learnpad-save-channel-dropdown-btn');
            const dropdownMenu = modal.querySelector('.learnpad-save-channel-dropdown-menu');

            // Close handlers
            closeBtn.addEventListener('click', () => this.closeSaveModal());
            cancelBtn.addEventListener('click', () => this.closeSaveModal());
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) this.closeSaveModal();
            });

            // File name input with IME composition handling (matches Aksorn Tool)
            let isComposing = false;
            
            fileNameInput.addEventListener('compositionstart', () => {
                isComposing = true;
            });
            
            fileNameInput.addEventListener('compositionend', (e) => {
                isComposing = false;
                // Sanitize after composition ends
                this.fileName = this.fileIO.sanitizeFileName(e.target.value);
                fileNameInput.value = this.fileName;
                this.updateSaveButtonState();
            });
            
            fileNameInput.addEventListener('input', (e) => {
                const raw = e.target.value;
                
                // Don't sanitize during IME composition (Thai/Chinese/Japanese input)
                if (isComposing) {
                    this.fileName = raw;
                    return;
                }
                
                // Sanitize immediately for non-composition input
                this.fileName = this.fileIO.sanitizeFileName(raw);
                fileNameInput.value = this.fileName;
                this.updateSaveButtonState();
            });

            // Dropdown toggle
            dropdownBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = dropdownMenu.style.display === 'block';
                
                if (isOpen) {
                    dropdownMenu.style.display = 'none';
                } else {
                    // Position dropdown using portal pattern
                    const rect = dropdownBtn.getBoundingClientRect();
                    dropdownMenu.style.cssText = `
                        position: fixed;
                        z-index: 9999;
                        background: #fff;
                        border: 1px solid #E6E7EB;
                        border-radius: 12px;
                        box-shadow: 0 10px 30px rgba(0,0,0,0.12);
                        overflow: auto;
                        max-height: 300px;
                        top: ${rect.bottom + window.scrollY}px;
                        left: ${rect.left + window.scrollX}px;
                        width: ${rect.width}px;
                        display: block;
                    `;
                }
            });

            // Close dropdown when clicking outside
            document.addEventListener('click', (e) => {
                if (this.saveModal && !dropdownBtn.contains(e.target) && !dropdownMenu.contains(e.target)) {
                    dropdownMenu.style.display = 'none';
                }
            });

            // Confirm button
            confirmBtn.addEventListener('click', async () => {
                await this.handleSave(this.currentMode);
            });
            
            // Set initial button state
            this.updateSaveButtonState();
        }
        
        updateSaveButtonState() {
            if (!this.saveModal) return;
            
            const confirmBtn = this.saveModal.querySelector('.learnpad-save-confirm');
            if (!confirmBtn) return;
            
            const hasChannel = this.selectedChannel !== null && this.selectedChannel !== undefined;
            const hasFileName = this.fileName && this.fileName.trim().length > 0;
            
            // Check login status for cloud channels
            let isLoggedIn = true;
            if (this.selectedChannel === SaveChannels.GDRIVE) {
                isLoggedIn = this.auth?.google?.isLoggedIn() || false;
            } else if (this.selectedChannel === SaveChannels.ONEDRIVE) {
                isLoggedIn = this.auth?.onedrive?.isLoggedIn() || false;
            }
            
            const shouldEnable = hasChannel && hasFileName && isLoggedIn;
            
            confirmBtn.disabled = !shouldEnable;
            confirmBtn.style.background = shouldEnable ? '#ED1C24' : '#C7C8D1';
            confirmBtn.style.cursor = shouldEnable ? 'pointer' : 'not-allowed';
        }

        // ========================================
        // PRIVATE: Validation Helpers
        // ========================================
        
        _validateFileName(fileName) {
            const sanitized = this.fileIO.sanitizeFileName(fileName.trim());
            if (!sanitized || sanitized.trim().length === 0) {
                const labels = this.getLabels();
                this.showError(labels.errorNameRequired || 'Please enter a valid file name');
                return null;
            }
            return sanitized;
        }

        _validateAuthentication() {
            const labels = this.getLabels();
            
            if (this.selectedChannel === SaveChannels.GDRIVE && !this.auth?.google?.isLoggedIn()) {
                this.showError(labels.errorLoginGoogleDrive || 'Please login to Google Drive first');
                return false;
            }
            
            if (this.selectedChannel === SaveChannels.ONEDRIVE && !this.auth?.onedrive?.isLoggedIn()) {
                this.showError(labels.errorLoginOneDrive || 'Please login to OneDrive first');
                return false;
            }
            
            return true;
        }

        // ========================================
        // PRIVATE: Progress Management
        // ========================================
        
        _showInitialProgress() {
            const labels = this.getLabels();
            this.showSavingProgressModal();
            this.updateSavingProgress(0, labels.preparing);
            this.updateSavingProgress(10, labels.checkingData);
            this.updateSavingProgress(20, labels.convertingData);
        }

        // ========================================
        // PRIVATE: Save Operations
        // ========================================
        
        async _performLocalSave(fileName, useFolderPicker) {
            console.warn('[LearnPad Export] 💾 _performLocalSave() START - fileName:', fileName, 'useFolderPicker:', useFolderPicker);
            const labels = this.getLabels();
            console.warn('[LearnPad Export] 📊 Progress 40% - savingData');
            this.updateSavingProgress(40, labels.savingData);
            
            console.warn('[LearnPad Export] 📂 Calling fileIO.exportToLocal()');
            const result = await this.fileIO.exportToLocal(fileName, useFolderPicker);
            console.warn('[LearnPad Export] 📂 exportToLocal() returned:', result);
            
            console.warn('[LearnPad Export] 📊 Progress 80% - downloadingFile');
            this.updateSavingProgress(80, labels.downloadingFile);
            
            console.warn('[LearnPad Export] 💾 _performLocalSave() END - returning:', result);
            return result;
        }

        async _performGoogleDriveSave(fileName) {
            const labels = this.getLabels();
            this.updateSavingProgress(40, labels.startingUpload);
            const result = await this.fileIO.exportToGoogleDrive(fileName);
            this.updateSavingProgress(80, labels.uploadingToGoogleDrive);
            return result;
        }

        async _performOneDriveSave(fileName) {
            const labels = this.getLabels();
            this.updateSavingProgress(40, labels.startingUpload);
            const result = await this.fileIO.exportToOneDrive(fileName);
            this.updateSavingProgress(80, labels.uploadingToOneDrive);
            return result;
        }

        // ========================================
        // PRIVATE: Result Handling
        // ========================================
        
        _completeProgress() {
            const labels = this.getLabels();
            this.updateSavingProgress(100, labels.saving);
            this.closeSavingProgressModal();
        }

        _showQuickSaveSuccess() {
            console.warn('[LearnPad Export] 🎉 _showQuickSaveSuccess() START');
            const labels = this.getLabels();
            console.warn('[LearnPad Export] 🌐 Labels:', labels);
            console.warn('[LearnPad Export] 💬 exportSuccess label:', labels.exportSuccess);
            
            // Quick Save: Toast only (no modal)
            console.warn('[LearnPad Export] 📢 Calling showToast()');
            this.showToast(labels.exportSuccess || 'ดาวน์โหลด LearnPad สำเร็จ', 'success');
            console.warn('[LearnPad Export] 📡 Dispatching learnpad:save:success event');
            window.dispatchEvent(new CustomEvent('learnpad:save:success'));
            console.warn('[LearnPad Export] 🎉 _showQuickSaveSuccess() END');
        }

        _showSaveAsSuccess() {
            const labels = this.getLabels();
            // Save As: Toast + Success modal
            this.showToast(labels.exportSuccess || 'ดาวน์โหลด LearnPad สำเร็จ', 'success');
            this.showSuccessModal();
            window.dispatchEvent(new CustomEvent('learnpad:save:success'));
        }

        _handleQuickSaveCancellation() {
            // Quick Save cancelled: just close progress (no modal reopen)
            this.closeSavingProgressModal();
        }

        _handleSaveAsCancellation() {
            // Save As cancelled: close progress and reopen modal
            this.closeSavingProgressModal();
            this.openSaveModal('saveAs');
        }

        _handleQuickSaveError(err) {
            console.error('[LearnPad Export] Quick Save failed:', err);
            this.closeSavingProgressModal();
            this.showError(err.message || 'Quick Save failed');
        }

        _handleSaveAsError(err) {
            console.error('[LearnPad Export] Save As failed:', err);
            this.closeSavingProgressModal();
            this.openSaveModal('saveAs'); // Reopen modal for retry
            this.showError(err.message || 'Save As failed');
        }

        // ========================================
        // PUBLIC: Quick Save Handler (Silent save with progress)
        // ========================================
        
        async handleQuickSave() {
            console.warn('[LearnPad Export] 🎯 handleQuickSave() START');
            
            if (this.isSaving) {
                console.warn('[LearnPad Export] ⚠️ Already saving, return');
                return;
            }

            // Validate
            console.warn('[LearnPad Export] 📝 Validating filename:', this.fileName);
            const sanitized = this._validateFileName(this.fileName);
            if (!sanitized) {
                console.warn('[LearnPad Export] ❌ Filename validation failed');
                return;
            }
            console.warn('[LearnPad Export] ✅ Filename validated:', sanitized);

            console.warn('[LearnPad Export] 🔐 Validating authentication');
            if (!this._validateAuthentication()) {
                console.warn('[LearnPad Export] ❌ Authentication validation failed');
                return;
            }
            console.warn('[LearnPad Export] ✅ Authentication validated');

            this.isSaving = true;
            console.warn('[LearnPad Export] 🔒 isSaving = true');

            try {
                // Show progress
                console.warn('[LearnPad Export] 📊 Showing initial progress');
                this._showInitialProgress();
                
                // Perform save based on channel
                let result;
                console.warn('[LearnPad Export] 💾 Selected channel:', this.selectedChannel, '(0=Local, 1=GDrive, 2=OneDrive)');
                
                if (this.selectedChannel === SaveChannels.LOCAL) {
                    const storageManager = this.fileIO.storageManager || window.LearnpadFileIO?.storageManager;
                    const fileHandle = storageManager?.getFileHandle?.();
                    const useFolderPicker = !fileHandle; // No fileHandle = first save, need picker
                    console.warn('[LearnPad Export] 💻 Local save - fileHandle:', !!fileHandle, 'useFolderPicker:', useFolderPicker);
                    result = await this._performLocalSave(sanitized, useFolderPicker);
                    console.warn('[LearnPad Export] 💻 Local save result:', result);
                    
                } else if (this.selectedChannel === SaveChannels.GDRIVE) {
                    console.warn('[LearnPad Export] ☁️ Google Drive save');
                    result = await this._performGoogleDriveSave(sanitized);
                    console.warn('[LearnPad Export] ☁️ Google Drive result:', result);
                    
                } else if (this.selectedChannel === SaveChannels.ONEDRIVE) {
                    console.warn('[LearnPad Export] ☁️ OneDrive save');
                    result = await this._performOneDriveSave(sanitized);
                    console.warn('[LearnPad Export] ☁️ OneDrive result:', result);
                }
                
                // Check cancellation
                if (result === undefined) {
                    console.warn('[LearnPad Export] 🚫 User cancelled, calling _handleQuickSaveCancellation()');
                    this._handleQuickSaveCancellation();
                    return;
                }

                // Success: Progress + Toast only (no success modal)
                console.warn('[LearnPad Export] ✅ Save successful, calling _completeProgress()');
                this._completeProgress();
                
                console.warn('[LearnPad Export] 🎉 Calling _showQuickSaveSuccess()');
                this._showQuickSaveSuccess();
                
                console.warn('[LearnPad Export] 🏁 handleQuickSave() END (success)');
                
            } catch (err) {
                console.error('[LearnPad Export] ❌ handleQuickSave() ERROR:', err);
                this._handleQuickSaveError(err);
            } finally {
                this.isSaving = false;
                console.warn('[LearnPad Export] 🔓 isSaving = false (finally)');
            }
        }

        // ========================================
        // PUBLIC: Save As Handler
        // ========================================
        
        async handleSaveAs() {
            if (this.isSaving) return;

            // Validate
            const sanitized = this._validateFileName(this.fileName);
            if (!sanitized) return;

            if (!this._validateAuthentication()) return;

            this.isSaving = true;

            try {
                // Close modal first
                if (this.saveModal) {
                    this.closeSaveModal();
                }
                
                // Show progress
                this._showInitialProgress();
                
                // Perform save based on channel
                let result;
                if (this.selectedChannel === SaveChannels.LOCAL) {
                    const useFolderPicker = true; // Save As always opens folder picker
                    result = await this._performLocalSave(sanitized, useFolderPicker);
                    
                } else if (this.selectedChannel === SaveChannels.GDRIVE) {
                    result = await this._performGoogleDriveSave(sanitized);
                    
                } else if (this.selectedChannel === SaveChannels.ONEDRIVE) {
                    result = await this._performOneDriveSave(sanitized);
                }
                
                // Check cancellation
                if (result === undefined) {
                    this._handleSaveAsCancellation();
                    return;
                }

                // Success
                this._completeProgress();
                this._showSaveAsSuccess();
                
            } catch (err) {
                this._handleSaveAsError(err);
            } finally {
                this.isSaving = false;
            }
        }

        // ========================================
        // PUBLIC: Legacy Handler (Backward Compatibility)
        // ========================================
        
        async handleSave(mode) {
            // Redirect to appropriate handler based on mode
            if (mode === 'save') {
                await this.handleQuickSave();
            } else {
                await this.handleSaveAs();
            }
        }

        closeSaveModal() {
            if (this.saveModal) {
                const overlay = this.saveModal.closest('.learnpad-modal-overlay');
                if (overlay) {
                    overlay.remove();
                }
                this.saveModal = null;
                this.isSaving = false;
            }
        }

        // ===========================
        // Saving Progress Modal (matches Aksorn Tool LoadingImportModal)
        // ===========================

        showSavingProgressModal() {
            console.log('[LearnPad Export] showSavingProgressModal() called');
            console.log('[LearnPad Export] this.savingProgressOverlay =', this.savingProgressOverlay);
            
            if (this.savingProgressOverlay) {
                console.log('[LearnPad Export] Modal already exists, returning early');
                return;
            }

            const labels = this.getLabels();
            console.log('[LearnPad Export] Creating new progress modal...');

            const overlay = document.createElement('div');
            overlay.className = 'learnpad-modal-overlay';
            overlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 1000000;
            `;

            const modal = document.createElement('div');
            modal.className = 'learnpad-saving-progress-modal';
            modal.style.cssText = `
                background: white;
                border-radius: 16px;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.06), 0 6px 12px rgba(0, 0, 0, 0.04);
                width: 380px;
                padding: 24px;
                overflow: hidden;
            `;

            modal.innerHTML = `
                <div style="display: grid; justify-items: center;">
                    <!-- Spinning logo -->
                    <img
                        src="./learnpad/images/assets-loading-aksorn.svg"
                        alt="loading icon"
                        width="80"
                        height="80"
                        class="learnpad-saving-spin"
                        style="user-select: none; margin-bottom: 16px; animation: learnpad-spin 1s linear infinite;"
                    />

                    <!-- Text and percentage row -->
                    <div style="
                        display: grid;
                        grid-template-columns: 1fr auto;
                        width: 100%;
                        align-items: center;
                        font-size: 16px;
                        margin-bottom: 12px;
                    ">
                        <span style="color: #5C5E70; font-size: 14px;" class="learnpad-saving-text">${labels.savingLearnpad}</span>
                        <strong style="color: #E53935;" class="learnpad-saving-percent">0%</strong>
                    </div>

                    <!-- Progress bar -->
                    <div style="
                        width: 100%;
                        height: 8px;
                        background: #ECECEC;
                        border-radius: 4px;
                        overflow: hidden;
                    ">
                        <div class="learnpad-saving-progress-fill" style="
                            width: 0%;
                            height: 100%;
                            background: #E53935;
                            border-radius: 4px;
                            transition: width 0.3s ease;
                        "></div>
                    </div>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);
            this.savingProgressOverlay = overlay;
            
            console.log('[LearnPad Export] Modal created and appended to body');
            console.log('[LearnPad Export] Modal element:', overlay);
            console.log('[LearnPad Export] Modal in DOM:', document.contains(overlay));
        }

        updateSavingProgress(percent, message) {
            if (!this.savingProgressOverlay) return;

            const percentEl = this.savingProgressOverlay.querySelector('.learnpad-saving-percent');
            const fillEl = this.savingProgressOverlay.querySelector('.learnpad-saving-progress-fill');
            const textEl = this.savingProgressOverlay.querySelector('.learnpad-saving-text');

            if (percentEl) {
                percentEl.textContent = `${Math.round(percent)}%`;
            }

            if (fillEl) {
                fillEl.style.width = `${percent}%`;
            }

            if (textEl && message) {
                textEl.textContent = message;
            }
        }

        closeSavingProgressModal() {
            if (this.savingProgressOverlay) {
                this.savingProgressOverlay.remove();
                this.savingProgressOverlay = null;
            }
        }

        // ===========================
        // Legacy Progress Bar (Deprecated)
        // ===========================

        showProgress(show, percent = 0, message = '') {
            // Deprecated: Use showSavingProgressModal() instead
            if (!this.saveModal) return;

            const progressDiv = this.saveModal.querySelector('.learnpad-save-progress');
            const fillDiv = this.saveModal.querySelector('.learnpad-save-progress-fill');
            const textDiv = this.saveModal.querySelector('.learnpad-save-progress-text');

            if (show) {
                progressDiv.style.display = 'block';
                fillDiv.style.width = `${percent}%`;
                textDiv.textContent = message;
            } else {
                progressDiv.style.display = 'none';
            }
        }

        showError(message) {
            alert(message);
        }
        
        showToast(message, type = 'success') {
            // Use centralized toast utility
            if (window.LearnpadToastUtils && window.LearnpadToastUtils.showToast) {
                window.LearnpadToastUtils.showToast(message, type);
            }
        }

        showSuccessModal() {
            const labels = this.getLabels();

            const overlay = document.createElement('div');
            overlay.className = 'learnpad-success-modal-overlay';

            const modal = document.createElement('div');
            modal.className = 'learnpad-success-modal';

            modal.innerHTML = `
                <div class="learnpad-success-modal-content">
                    <svg width="80" height="80" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <circle opacity="0.2" cx="20" cy="20" r="20" fill="#6FCF97"></circle>
                        <circle cx="19.9995" cy="19.9995" r="13.8824" fill="#6FCF97"></circle>
                        <path d="M17.6687 27.0442L12.4687 21.5067C12.1563 21.174 12.1563 20.6346 12.4687 20.3019L13.6 19.0971C13.9124 18.7643 14.419 18.7643 14.7314 19.0971L18.2344 22.8274L25.7373 14.8374C26.0498 14.5047 26.5563 14.5047 26.8687 14.8374L28.0001 16.0422C28.3125 16.3749 28.3125 16.9143 28.0001 17.247L18.8001 27.0443C18.4876 27.377 17.9811 27.3769 17.6687 27.0442Z" fill="white"></path>
                    </svg>
                    <div style="display: flex; gap: 6px; align-items: center; margin-top: 16px;">
                        <span class="learnpad-success-modal-title">${labels.saveSuccessTitle}</span>
                    </div>
                    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; margin-top: 8px;">
                        <span class="learnpad-success-modal-message">${labels.saveSuccessMessage}</span>
                    </div>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            // User must click to close (no auto-close)
            overlay.addEventListener('click', (e) => {
                // Only close if clicking overlay (not modal content)
                if (e.target === overlay) {
                    overlay.remove();
                }
            });
            
            // Add OK button for explicit close
            const okButton = document.createElement('button');
            okButton.className = 'learnpad-success-modal-button';
            okButton.textContent = this.getLabels().ok || 'OK';
            okButton.addEventListener('click', () => {
                overlay.remove();
            });
            modal.querySelector('div').appendChild(okButton);
            
            // Show toast immediately when modal appears
            const toastLabels = this.getLabels();
            this.showToast(toastLabels.downloadSuccess || 'ดาวน์โหลด LearnPad สำเร็จ', 'success');
        }
    }

    // ===========================
    // Initialize
    // ===========================
    
    window.LearnpadExportManager = LearnpadExportManager;
    window.learnpadExport = new LearnpadExportManager();

})();
