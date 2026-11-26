/**
 * LearnPad Import UI Manager
 * Manages Import modal with board selection
 * 
 * Based on aksorn-tool ImportFileWhiteboard.tsx
 * Converted to Vanilla JS with event-driven architecture
 * 
 * Features:
 * - Import modal with channel selection (Local, Google Drive, OneDrive)
 * - Board selection with filtering and preview
 * - OAuth integration for cloud providers  
 * - Progress tracking (type = 'download')
 * - Decryption support
 */

(function() {
    'use strict';

    const ICON_PROFILE_PLACEHOLDER = './learnpad/images/assets-profile-sky.svg';

    // ===========================
    // LearnpadImportManager  
    // ===========================
    
    class LearnpadImportManager {
        constructor() {
            this.storage = window.learnpadStorage;
            this.fileIO = window.LearnpadFileIO;
            this.auth = window.LearnpadAuth;
            
            // Language state (LOCKED to initial system language, NO switching)
            this.currentLanguage = window.LearnpadAuth?.getLanguage?.() || 'th';
            
            this.importModal = null;
            this.googleProfile = null;
            this.oneDriveProfile = null;
            this.importFilteredSlideKeys = [];
            
            // Pagination state (matches TOC pattern)
            this.itemsPerPage = 4; // Default 4 boards per page
            this.pageByGroup = {}; // { slideKey: currentPage }
            
            // File listing modal state
            this.fileListModal = null;
            this.fileListOverlay = null;
            this.selectedFileId = null;
            this.currentFileListProvider = null;
            
            // Pending import state (for after OAuth login)
            this.pendingImportProvider = null;
            
            // Loading toast reference
            this.loadingToast = null;
            
            this.setupEventListeners();
        }

        // ===========================
        // Language Management
        // ===========================
        
        getLabels() {
            // Always read from LearnpadAuth for latest language
            // Don't use cached this.currentLanguage (may be stale)
            const lang = window.LearnpadAuth?.getLanguage?.() || this.currentLanguage || 'th';
            return window.LearnpadLabels.getLabels(lang);
        }

        // ===========================
        // Event Listeners
        // ===========================
        
        setupEventListeners() {
            window.addEventListener('oauth:google:tokenReceived', (e) => {
                this.refreshGoogleProfile().then(() => {
                    // Update profile display in modal (if open)
                    this.updateImportProfileDisplay();
                    
                    // If import was pending, show file listing modal
                    if (this.pendingImportProvider === 'google-drive') {
                        this.pendingImportProvider = null;
                        
                        const labels = this.getLabels();
                        this.showLoadingToast(labels.loading || 'กำลังโหลด...');
                        
                        setTimeout(() => {
                            this.showFileListingModal('google-drive').catch(err => {
                                console.error('[LearnPad Import] Failed to show Google Drive files:', err);
                                this.showErrorToast(err.message || labels.loadFilesFailed);
                            }).finally(() => {
                                this.hideLoadingToast();
                            });
                        }, 500);
                    }
                });
            });

            window.addEventListener('oauth:onedrive:tokenReceived', (e) => {
                this.refreshOneDriveProfile().then(() => {
                    // Update profile display in modal (if open)
                    this.updateImportProfileDisplay();
                    
                    // If import was pending, show file listing modal
                    if (this.pendingImportProvider === 'onedrive') {
                        this.pendingImportProvider = null;
                        
                        const labels = this.getLabels();
                        this.showLoadingToast(labels.loading || 'กำลังโหลด...');
                        
                        setTimeout(() => {
                            this.showFileListingModal('onedrive').catch(err => {
                                console.error('[LearnPad Import] Failed to show OneDrive files:', err);
                                this.showErrorToast(err.message || labels.loadFilesFailed);
                            }).finally(() => {
                                this.hideLoadingToast();
                            });
                        }, 500);
                    }
                });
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
            } catch (err) {
                console.error('[LearnPad Import] Failed to fetch Google profile:', err);
                this.googleProfile = null;
            }
        }

        async refreshOneDriveProfile() {
            if (!this.auth?.onedrive?.isLoggedIn()) {
                this.oneDriveProfile = null;
                return;
            }

            try {
                this.oneDriveProfile = await this.auth.onedrive.fetchProfile();
            } catch (err) {
                console.error('[LearnPad Import] Failed to fetch OneDrive profile:', err);
                this.oneDriveProfile = null;
            }
        }

        // ===========================
        // Import Modal
        // ===========================
        
        async openImportModal() {
            // Use locked language (do NOT reload from LearnpadAuth)
            const labels = this.getLabels();

            // Refresh profiles
            await this.refreshGoogleProfile();
            await this.refreshOneDriveProfile();

            // Check provider availability
            const googleEnabled = this.auth?.getGoogleEnabled?.() === true;
            const microsoftEnabled = this.auth?.getMicrosoftEnabled?.() === true;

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
            modal.className = 'learnpad-import-modal';
            modal.style.cssText = `
                background: white;
                border-radius: 20px;
                width: 90%;
                max-width: 560px;
                padding: 0;
                overflow: hidden;
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.18);
                position: relative;
            `;

            modal.innerHTML = `
                <!-- Header -->
                <div style="
                    display: flex;
                    align-items: center;
                    padding: 18px 20px 8px;
                    border-bottom: 1px solid #EEF0F3;
                ">
                    <div style="flex: 1;">
                        <div style="
                            font-size: 20px;
                            font-weight: 800;
                            color: #1F2330;
                            margin-bottom: 4px;
                        ">${labels.importFile || '��������'}</div>
                        <div style="
                            color: #8A8FA3;
                            font-size: 13px;
                        ">${labels.selectImportChannel || '���͡��ͧ�ҧ㹡�ù������� LearnPad'}</div>
                    </div>
                    <button class="learnpad-import-close" style="
                        margin: 2px 0 0 0;
                        background: transparent;
                        border: none;
                        cursor: pointer;
                        padding: 4px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        transition: opacity 0.2s;
                    ">
                        <img src="./learnpad/images/close.svg" alt="Close" width="20" height="20" style="display: block;">
                    </button>
                </div>

                <!-- Body -->
                <div style="padding: 16px;">
                    <div style="display: grid; gap: 12px;">
                        <!-- Local -->
                        <div>
                            <button class="learnpad-import-option" data-provider="local" style="
                                width: 100%;
                                text-align: left;
                                padding: 12px 14px;
                                border-radius: 12px;
                                border: 1px solid #EFEFF2;
                                background: #F7F8FA;
                                cursor: pointer;
                                display: flex;
                                align-items: center;
                                gap: 10px;
                                box-shadow: inset 0 1px 0 #fff;
                                transition: background 0.15s ease, transform 0.02s ease;
                                position: relative;
                            ">
                                <img src="./learnpad/images/assets-this-pc.svg" alt="" width="20" height="20" style="display: block; flex: 0 0 auto;">
                                <span style="font-weight: 600; flex: 1; color: #1F2330;">${labels.importFromLocal || '����� LearnPad �ҡ�ػ�ó�ͧ�ѹ'}</span>
                            </button>
                        </div>

                        <!-- Google Drive -->
                        ${googleEnabled ? `
                        <div>
                            <button class="learnpad-import-option" data-provider="google-drive" style="
                                width: 100%;
                                text-align: left;
                                padding: 12px 14px;
                                border-radius: 12px;
                                border: 1px solid #EFEFF2;
                                background: #F7F8FA;
                                cursor: pointer;
                                display: flex;
                                align-items: center;
                                gap: 10px;
                                box-shadow: inset 0 1px 0 #fff;
                                transition: background 0.15s ease, transform 0.02s ease;
                                position: relative;
                            ">
                                <img src="./learnpad/images/assets-google-drive.svg" alt="" width="20" height="20" style="display: block; flex: 0 0 auto;">
                                <span style="font-weight: 600; flex: 1; color: #1F2330;">${labels.importFromGoogleDrive || '����� LearnPad �ҡ Google Drive'}</span>
                            </button>
                            <!-- Profile / Login for Google Drive -->
                            <div class="learnpad-import-gdrive-profile" style="margin-top: 8px;"></div>
                        </div>
                        ` : ''}

                        <!-- OneDrive -->
                        ${microsoftEnabled ? `
                        <div>
                            <button class="learnpad-import-option" data-provider="onedrive" style="
                                width: 100%;
                                text-align: left;
                                padding: 12px 14px;
                                border-radius: 12px;
                                border: 1px solid #EFEFF2;
                                background: #F7F8FA;
                                cursor: pointer;
                                display: flex;
                                align-items: center;
                                gap: 10px;
                                box-shadow: inset 0 1px 0 #fff;
                                transition: background 0.15s ease, transform 0.02s ease;
                                position: relative;
                            ">
                                <img src="./learnpad/images/assets-one-drive.svg" alt="" width="20" height="20" style="display: block; flex: 0 0 auto;">
                                <span style="font-weight: 600; flex: 1; color: #1F2330;">${labels.importFromOneDrive || '����� LearnPad �ҡ OneDrive'}</span>
                            </button>
                            <!-- Profile / Login for OneDrive -->
                            <div class="learnpad-import-onedrive-profile" style="margin-top: 8px;"></div>
                        </div>
                        ` : ''}
                    </div>
                </div>

                <!-- Footer spacer -->
                <div style="height: 8px;"></div>

                <style>
                    .learnpad-import-close:hover {
                        opacity: 0.6;
                    }
                    .learnpad-import-option:hover {
                        background: #F0F3F8 !important;
                    }
                    .learnpad-import-option:active {
                        transform: scale(0.998);
                    }
                </style>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            this.importModal = modal;

            // Update profiles display
            this.updateImportProfileDisplay();

            // Attach event listeners
            this.attachImportModalListeners(overlay, modal);
        }

        updateImportProfileDisplay() {
            if (!this.importModal) return;

            // Update Google Drive profile (only if logged in)
            const gdriveProfile = this.importModal.querySelector('.learnpad-import-gdrive-profile');
            if (gdriveProfile) {
                if (this.googleProfile && this.auth?.getGoogleEnabled?.() === true) {
                    // Show profile + switch account button
                    this.renderImportProfile(gdriveProfile, this.googleProfile, 'google');
                } else {
                    // Clear profile section (channel button handles login)
                    gdriveProfile.innerHTML = '';
                }
            }

            // Update OneDrive profile (only if logged in)
            const onedriveProfile = this.importModal.querySelector('.learnpad-import-onedrive-profile');
            if (onedriveProfile) {
                if (this.oneDriveProfile && this.auth?.getMicrosoftEnabled?.() === true) {
                    // Show profile + switch account button
                    this.renderImportProfile(onedriveProfile, this.oneDriveProfile, 'onedrive');
                } else {
                    // Clear profile section (channel button handles login)
                    onedriveProfile.innerHTML = '';
                }
            }
        }

        renderImportProfile(container, profile, provider) {
            const labels = this.getLabels();
            const isGoogle = provider === 'google';
            
            const picture = isGoogle 
                ? profile?.picture 
                : profile?.photo || profile?.avatar;
            
            const name = isGoogle
                ? profile?.name
                : profile?.displayName || profile?.userPrincipalName;

            const email = isGoogle
                ? profile?.email
                : profile?.mail || profile?.userPrincipalName;

            container.innerHTML = `
                <!-- Profile display only (no import button) -->
                <div style="margin-bottom: 8px;">
                    <button
                        class="learnpad-import-profile-switch"
                        data-provider="${provider}"
                        style="
                            width: 100%;
                            height: 36px;
                            border-radius: 18px;
                            border: 1px solid #0099DB;
                            background: #FFFFFF;
                            display: flex;
                            align-items: center;
                            justify-content: space-between;
                            padding: 0 12px;
                            cursor: pointer;
                            gap: 10px;
                        "
                    >
                        <span style="display: flex; align-items: center; gap: 8px;">
                            <img
                                src="${picture || ICON_PROFILE_PLACEHOLDER}"
                                alt="profile"
                                style="
                                    width: 24px;
                                    height: 24px;
                                    border-radius: 50%;
                                    object-fit: cover;
                                "
                                onerror="this.src='${ICON_PROFILE_PLACEHOLDER}'"
                            >
                            <span style="
                                font-size: 13px;
                                font-weight: 600;
                                color: #111827;
                                max-width: 160px;
                                overflow: hidden;
                                text-overflow: ellipsis;
                                white-space: nowrap;
                            ">${name || email || 'Unknown'}</span>
                        </span>
                        <div style="
                            color: #0099DB;
                            font-size: 13px;
                            font-weight: 600;
                            display: flex;
                            align-items: center;
                            gap: 6px;
                        ">
                            <img
                                width="16"
                                height="16"
                                src="${ICON_PROFILE_PLACEHOLDER}"
                                alt="profile"
                            >
                            ${labels.switchAccountOther || 'เลือกบัญชีอื่น'}
                        </div>
                    </button>
                </div>
            `;

            // Attach event listener
            const switchBtn = container.querySelector('.learnpad-import-profile-switch');
            if (switchBtn) {
                switchBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    this.handleSwitchAccount(provider);
                });
            }
        }

        async handleLogin(provider) {
            if (provider === 'google') {
                if (this.auth) {
                    const success = this.auth.requestGoogleLogin('import');
                    if (!success) {
                        console.warn('[LearnPad Import] OAuth request failed (not in iframe/webview)');
                    }
                }
            } else if (provider === 'onedrive') {
                if (this.auth) {
                    const success = this.auth.requestOneDriveLogin('import');
                    if (!success) {
                        console.warn('[LearnPad Import] OAuth request failed (not in iframe/webview)');
                    }
                }
            }
        }

        async handleSwitchAccount(provider) {
            if (provider === 'google') {
                if (this.auth) {
                    const success = this.auth.requestGoogleSwitch();
                    if (!success) {
                        console.warn('[LearnPad Import] OAuth switch failed (not in iframe/webview)');
                    }
                }
            } else if (provider === 'onedrive') {
                if (this.auth) {
                    const success = this.auth.requestOneDriveSwitch();
                    if (!success) {
                        console.warn('[LearnPad Import] OAuth switch failed (not in iframe/webview)');
                    }
                }
            }
        }

        attachImportModalListeners(overlay, modal) {
            // Close button (X)
            const closeBtn = modal.querySelector('.learnpad-import-close');
            if (closeBtn) {
                closeBtn.addEventListener('click', () => {
                    this.closeImportModal();
                });
            }

            // Close on overlay click
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    this.closeImportModal();
                }
            });

            // Import option buttons
            const optionBtns = modal.querySelectorAll('.learnpad-import-option');
            optionBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    const provider = btn.dataset.provider;
                    if (!btn.disabled) {
                        this.handleImportOptionClick(provider);
                    }
                });
            });
        }

        async handleImportOptionClick(provider) {
            const labels = this.getLabels();
            
            try {
                if (provider === 'local') {
                    // Local device import - immediately show file picker
                    await this.handleImportFromLocal();
                } else if (provider === 'google-drive') {
                    // Check if logged in
                    if (!this.auth?.google?.isLoggedIn()) {
                        // Request login
                        this.auth.requestGoogleLogin('import');
                        this.closeImportModal();
                        
                        // Set pending state to show file listing after login
                        this.pendingImportProvider = 'google-drive';
                        return;
                    }
                    
                    // Already logged in - show loading and open file listing
                    this.closeImportModal();
                    
                    // Show loading toast
                    this.showLoadingToast(labels.loading || 'กำลังโหลด...');
                    
                    try {
                        await this.showFileListingModal('google-drive');
                    } catch (err) {
                        console.error('[LearnPad Import] Google Drive import failed:', err);
                        this.showErrorToast(err.message || labels.loadFilesFailed);
                    } finally {
                        this.hideLoadingToast();
                    }
                } else if (provider === 'onedrive') {
                    // Check if logged in
                    if (!this.auth?.onedrive?.isLoggedIn()) {
                        // Request login
                        this.auth.requestOneDriveLogin('import');
                        this.closeImportModal();
                        
                        // Set pending state to show file listing after login
                        this.pendingImportProvider = 'onedrive';
                        return;
                    }
                    
                    // Already logged in - show loading and open file listing
                    this.closeImportModal();
                    
                    // Show loading toast
                    this.showLoadingToast(labels.loading || 'กำลังโหลด...');
                    
                    try {
                        await this.showFileListingModal('onedrive');
                    } catch (err) {
                        console.error('[LearnPad Import] OneDrive import failed:', err);
                        this.showErrorToast(err.message || labels.loadFilesFailed);
                    } finally {
                        this.hideLoadingToast();
                    }
                }
            } catch (err) {
                console.error('[LearnPad Import] Import failed:', err);
                this.showError(err.message || 'Import failed');
            }
        }

        async handleImportFromLocal() {
            this.closeImportModal();
            
            try {
                // Step 1: Pick file and read data
                const importData = await this.pickAndReadImportFile();
                
                if (!importData) {
                    return; // User cancelled
                }

                // Step 2: Show board selection modal
                this.showBoardSelectionModal(importData);
                
            } catch (err) {
                console.error('[LearnPad SaveImport] Import from local failed:', err);
                this.showErrorToast(err.message || this.getLabels().importErrorInvalidFile || 'Import �������: ���ͧ�ҡ������١��ͧ��������������');
            }
        }

        async pickAndReadImportFile() {
            return new Promise((resolve, reject) => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json,application/json';
                
                input.onchange = async (e) => {
                    try {
                        const file = e.target.files[0];
                        if (!file) {
                            resolve(null);
                            return;
                        }

                        const text = await file.text();
                        const data = JSON.parse(text);
                        
                        // Basic validation - support both encrypted and unencrypted formats
                        // Encrypted format: { encrypted, iv, wrappedKey, keyIv, version }
                        // Unencrypted format: { boardData: { boards: [] } }
                        const isEncrypted = data.encrypted !== undefined;
                        const isUnencrypted = data.boardData && data.boardData.boards && Array.isArray(data.boardData.boards);
                        
                        if (!isEncrypted && !isUnencrypted) {
                            throw new Error('Invalid import data format');
                        }
                        
                        resolve(data);
                        
                    } catch (err) {
                        reject(err);
                    }
                };

                input.click();
            });
        }

        closeImportModal() {
            if (this.importModal) {
                const overlay = this.importModal.closest('.learnpad-modal-overlay');
                if (overlay) {
                    overlay.remove();
                }
                this.importModal = null;
            }
        }

        // ===========================
        // File Listing Modal
        // ===========================
        
        async showFileListingModal(provider) {
            const labels = this.getLabels();
            this.currentFileListProvider = provider;
            this.selectedFileId = null;
            
            // Create overlay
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
            modal.className = 'learnpad-file-list-modal';
            modal.style.cssText = `
                background: white;
                border-radius: 16px;
                width: 90%;
                max-width: 700px;
                max-height: 80vh;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            `;
            
            // Header
            const header = document.createElement('div');
            header.style.cssText = `
                padding: 20px 24px;
                border-bottom: 1px solid #e0e0e0;
                display: flex;
                justify-content: space-between;
                align-items: center;
            `;
            
            const title = document.createElement('h3');
            title.textContent = provider === 'google-drive' 
                ? labels.fileSelectGoogleDrive 
                : labels.fileSelectOneDrive;
            title.style.cssText = `
                margin: 0;
                fontSize: 18px;
                fontWeight: 700;
                color: #1F2330;
            `;
            header.appendChild(title);
            
            const closeBtn = document.createElement('button');
            closeBtn.className = 'cancel-drag';
            closeBtn.style.cssText = `
                background: transparent;
                border: none;
                cursor: pointer;
                padding: 4px;
                display: flex;
                align-items: center;
                justify-content: center;
            `;
            closeBtn.innerHTML = '<img src="./learnpad/images/close.svg" alt="Close" width="20" height="20">';
            closeBtn.addEventListener('click', () => this.closeFileListModal());
            header.appendChild(closeBtn);
            
            modal.appendChild(header);
            
            // Body (file list container)
            const body = document.createElement('div');
            body.className = 'learnpad-file-list-body';
            body.style.cssText = `
                flex: 1;
                overflow-y: auto;
                padding: 16px 24px;
            `;
            
            // Show loading
            body.innerHTML = `
                <div style="
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 40px;
                    gap: 16px;
                ">
                    <div style="
                        width: 40px;
                        height: 40px;
                        border: 3px solid #f3f4f6;
                        border-top: 3px solid #dc2626;
                        border-radius: 50%;
                        animation: spin 1s linear infinite;
                    "></div>
                    <div style="color: #6b7280; font-size: 14px;">${labels.loadingFiles}</div>
                </div>
            `;
            
            modal.appendChild(body);
            
            overlay.appendChild(modal);
            document.body.appendChild(overlay);
            
            this.fileListModal = modal;
            this.fileListOverlay = overlay;
            
            // Add spinner animation
            const style = document.createElement('style');
            style.textContent = `
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
            `;
            document.head.appendChild(style);
            
            // Load files
            try {
                const files = provider === 'google-drive' 
                    ? await this.fileIO.listGoogleDriveFiles()
                    : await this.fileIO.listOneDriveFiles();
                
                this.renderFileList(body, files, provider);
                
            } catch (err) {
                console.error('[LearnPad Import] Failed to load files:', err);
                body.innerHTML = `
                    <div style="
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        padding: 40px;
                        gap: 12px;
                        color: #6b7280;
                    ">
                        <svg width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <div style="font-size: 16px; font-weight: 600; color: #374151;">${labels.loadFilesFailed}</div>
                        <div style="font-size: 14px;">${err.message}</div>
                    </div>
                `;
            }
        }
        
        renderFileList(container, files, provider) {
            const labels = this.getLabels();
            
            if (!files || files.length === 0) {
                container.innerHTML = `
                    <div style="
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        padding: 40px;
                        gap: 12px;
                        color: #6b7280;
                    ">
                        <svg width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                        </svg>
                        <div style="font-size: 16px; font-weight: 600; color: #374151;">${labels.noJsonFiles}</div>
                        <div style="font-size: 14px; text-align: center;">${labels.noJsonFilesDesc}</div>
                    </div>
                `;
                return;
            }
            
            // Create card container
            const cardContainer = document.createElement('div');
            cardContainer.style.cssText = `
                display: flex;
                flex-direction: column;
                gap: 8px;
            `;
            
            // Create card for each file
            files.forEach(file => {
                const card = document.createElement('div');
                card.className = 'learnpad-file-card';
                card.dataset.fileId = file.id;
                card.style.cssText = `
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 12px 16px;
                    border: 1px solid #e5e7eb;
                    border-radius: 8px;
                    background: white;
                    transition: background 0.15s, box-shadow 0.15s;
                    cursor: pointer;
                `;
                
                // Left: File info (2 lines)
                const fileInfo = document.createElement('div');
                fileInfo.style.cssText = `
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                    min-width: 0;
                `;
                
                // Line 1: File name (truncated)
                const fileName = document.createElement('div');
                fileName.style.cssText = `
                    color: #111827;
                    font-weight: 500;
                    font-size: 14px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                `;
                fileName.textContent = file.name;
                fileName.title = file.name; // Show full name on hover
                fileInfo.appendChild(fileName);
                
                // Line 2: Date/time
                const fileDate = document.createElement('div');
                fileDate.style.cssText = `
                    color: #6b7280;
                    font-size: 12px;
                `;
                const dateString = provider === 'google-drive' ? file.modifiedTime : file.lastModifiedDateTime;
                fileDate.textContent = this.formatDate(dateString);
                fileInfo.appendChild(fileDate);
                
                card.appendChild(fileInfo);
                
                // Right: Select button
                const selectBtn = document.createElement('button');
                selectBtn.className = 'learnpad-file-select-btn';
                selectBtn.style.cssText = `
                    background: #2563eb;
                    color: white;
                    border: none;
                    border-radius: 6px;
                    padding: 8px 24px;
                    font-size: 14px;
                    font-weight: 500;
                    cursor: pointer;
                    white-space: nowrap;
                    transition: background 0.15s;
                    margin-left: 16px;
                `;
                selectBtn.textContent = labels.selectFileButton || 'เลือก';
                
                // Button hover effect
                selectBtn.addEventListener('mouseenter', () => {
                    selectBtn.style.background = '#1d4ed8';
                });
                selectBtn.addEventListener('mouseleave', () => {
                    if (!selectBtn.disabled) {
                        selectBtn.style.background = '#2563eb';
                    }
                });
                
                // Button click handler - Direct download
                selectBtn.addEventListener('click', async (e) => {
                    e.stopPropagation(); // Prevent card click
                    
                    // Disable button and show loading
                    selectBtn.disabled = true;
                    selectBtn.style.opacity = '0.6';
                    selectBtn.style.cursor = 'not-allowed';
                    const originalText = selectBtn.textContent;
                    selectBtn.textContent = labels.downloading || 'กำลังโหลด...';
                    
                    try {
                        // Download file
                        const fileData = provider === 'google-drive'
                            ? await this.fileIO.downloadGoogleDriveFile(file.id)
                            : await this.fileIO.downloadOneDriveFile(file.id);
                        
                        // Close file list modal
                        this.closeFileListModal();
                        
                        // Show board selection modal
                        this.showBoardSelectionModal(fileData);
                        
                    } catch (err) {
                        console.error('[LearnPad Import] Download error:', err);
                        alert(labels.downloadError || 'เกิดข้อผิดพลาดในการดาวน์โหลดไฟล์');
                        
                        // Re-enable button
                        selectBtn.disabled = false;
                        selectBtn.style.opacity = '1';
                        selectBtn.style.cursor = 'pointer';
                        selectBtn.textContent = originalText;
                    }
                });
                
                card.appendChild(selectBtn);
                
                // Card hover effect
                card.addEventListener('mouseenter', () => {
                    card.style.background = '#f9fafb';
                    card.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.1)';
                });
                card.addEventListener('mouseleave', () => {
                    card.style.background = 'white';
                    card.style.boxShadow = 'none';
                });
                
                cardContainer.appendChild(card);
            });
            
            container.innerHTML = '';
            container.appendChild(cardContainer);
        }
        
        formatFileSize(bytes) {
            if (!bytes) return '-';
            const kb = bytes / 1024;
            if (kb < 1024) return kb.toFixed(1) + ' KB';
            const mb = kb / 1024;
            return mb.toFixed(1) + ' MB';
        }
        
        formatDate(dateString) {
            if (!dateString) return '-';
            const date = new Date(dateString);
            
            // Read current language from LearnpadAuth (same as getLabels)
            const lang = window.LearnpadAuth?.getLanguage?.() || this.currentLanguage || 'th';
            
            // Thai format: 19/1/2569 16:17:20 (Buddhist Era)
            // English format: 1/19/2026 4:17:20 PM (Christian Era)
            if (lang === 'th') {
                const day = date.getDate();
                const month = date.getMonth() + 1;
                const year = date.getFullYear() + 543; // Buddhist Era
                const hours = date.getHours().toString().padStart(2, '0');
                const minutes = date.getMinutes().toString().padStart(2, '0');
                const seconds = date.getSeconds().toString().padStart(2, '0');
                return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
            } else {
                const month = date.getMonth() + 1;
                const day = date.getDate();
                const year = date.getFullYear();
                let hours = date.getHours();
                const minutes = date.getMinutes().toString().padStart(2, '0');
                const seconds = date.getSeconds().toString().padStart(2, '0');
                const ampm = hours >= 12 ? 'PM' : 'AM';
                hours = hours % 12;
                hours = hours ? hours : 12; // 0 should be 12
                return `${month}/${day}/${year} ${hours}:${minutes}:${seconds} ${ampm}`;
            }
        }
        
        async handleFileSelect() {
            if (!this.selectedFileId) {
                const labels = this.getLabels();
                alert(labels.pleaseSelectFile);
                return;
            }
            
            const provider = this.currentFileListProvider;
            const labels = this.getLabels();
            
            try {
                // Show loading
                const body = this.fileListModal.querySelector('.learnpad-file-list-body');
                body.innerHTML = `
                    <div style="
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        padding: 40px;
                        gap: 16px;
                    ">
                        <div style="
                            width: 40px;
                            height: 40px;
                            border: 3px solid #f3f4f6;
                            border-top: 3px solid #dc2626;
                            border-radius: 50%;
                            animation: spin 1s linear infinite;
                        "></div>
                        <div style="color: #6b7280; font-size: 14px;">${labels.downloading}</div>
                    </div>
                `;
                
                // Download file
                const fileData = provider === 'google-drive'
                    ? await this.fileIO.downloadGoogleDriveFile(this.selectedFileId)
                    : await this.fileIO.downloadOneDriveFile(this.selectedFileId);
                
                // Close file list modal
                this.closeFileListModal();
                
                // Show board selection modal
                this.showBoardSelectionModal(fileData);
                
            } catch (err) {
                console.error('[LearnPad Import] File download failed:', err);
                alert(labels.downloadFileFailed + ': ' + err.message);
            }
        }
        
        closeFileListModal() {
            if (this.fileListOverlay) {
                this.fileListOverlay.remove();
                this.fileListOverlay = null;
            }
            this.fileListModal = null;
            this.selectedFileId = null;
            this.currentFileListProvider = null;
        }

        // ===========================
        // Board Selection Modal
        // ===========================

        async showBoardSelectionModal(importData) {
            const labels = this.getLabels();
            
            // Decrypt if encrypted
            let decryptedData = importData;
            if (importData.encrypted) {
                try {
                    const encryption = window.LearnpadData?.encryption;
                    if (!encryption) {
                        throw new Error('Encryption service not available');
                    }

                    // Show loading indicator
                    this.showDecryptingIndicator();

                    const encryptedPayload = {
                        encrypted: importData.encrypted,
                        iv: importData.iv,
                        wrappedKey: importData.wrappedKey,
                        keyIv: importData.keyIv,
                        version: importData.version
                    };
                    
                    decryptedData = await encryption.decrypt(encryptedPayload, 'learnpad-secret-key-2024');
                    
                    // Hide loading indicator
                    this.hideDecryptingIndicator();
                    
                    if (!decryptedData) {
                        throw new Error('Decryption failed');
                    }
                } catch (err) {
                    this.hideDecryptingIndicator();
                    this.showErrorToast(this.getLabels().importErrorDecryption || 'Import �������: �������ö�ʹ���������');
                    return;
                }
            }

            const boards = decryptedData.boardData.boards;
            
            // Initialize state
            this.allImportBoards = boards;
            this.selectedBoards = new Set(); // Start with empty selection
            this.importData = decryptedData;
            this.importSearchText = '';
            this.importFilteredSlideKeys = [];

            // Create modal overlay
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-modal-overlay';
            Object.assign(overlay.style, {
                position: 'fixed',
                top: '0',
                left: '0',
                right: '0',
                bottom: '0',
                background: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: '999999'
            });

            // Create draggable modal
            const modal = document.createElement('div');
            modal.className = 'learnpad-board-selection-modal';
            Object.assign(modal.style, {
                background: 'white',
                borderRadius: '16px',
                width: '90%',
                maxWidth: '1000px',
                height: '85vh',
                maxHeight: '800px',
                boxShadow: '0 10px 40px rgba(0, 0, 0, 0.15)',
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
            });

            // Modal content container
            const modalContent = document.createElement('div');
            modalContent.style.cssText = `
                display: flex;
                flex-direction: column;
                height: 100%;
                overflow: hidden;
            `;

            // Header (draggable)
            const header = this.createImportHeader(boards.length);
            modalContent.appendChild(header);

            // Search bar
            const searchBar = this.createImportSearchBar();
            modalContent.appendChild(searchBar);

            // Body (boards display)
            const body = this.createImportBody();
            modalContent.appendChild(body);

            // Footer (action buttons)
            const footer = this.createImportFooter();
            modalContent.appendChild(footer);

            modal.appendChild(modalContent);
            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            this.boardSelectionModal = modal;
            this.boardSelectionOverlay = overlay;
            this.importBodyElement = body;
            this.importRenderer = null; // Will be set by renderImportBody

            // Reset filter state
            this.importFilteredSlideKeys = [];

            // Make draggable
            this.makeImportModalDraggable(modal, header);

            // Render initial board list
            this.renderImportBody();

            // Attach event listeners
            this.attachBoardSelectionListeners(overlay, modal);
        }

        // ===========================
        // Import Modal Components
        // ===========================

        createImportHeader(boardCount) {
            const labels = this.getLabels();
            const header = document.createElement('div');
            header.className = 'learnpad-import-header draggable-handle';
            Object.assign(header.style, {
                padding: '20px 24px',
                borderBottom: '1px solid #e0e0e0',
                cursor: 'move',
                userSelect: 'none',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'white',
                borderRadius: '16px 16px 0 0'
            });

            // Left: Title
            const left = document.createElement('div');
            left.style.display = 'flex';
            left.style.alignItems = 'center';
            left.style.gap = '12px';

            const title = document.createElement('h3');
            title.textContent = labels.selectBoardsToImport || '���͡ LearnPad ����ͧ��ù����';
            Object.assign(title.style, {
                margin: '0',
                fontSize: '18px',
                fontWeight: '700',
                color: '#1F2330'
            });
            left.appendChild(title);

            header.appendChild(left);

            // Right: Count + Close
            const right = document.createElement('div');
            right.style.display = 'flex';
            right.style.alignItems = 'center';
            right.style.gap = '16px';

            // Count badge
            const countBadge = document.createElement('div');
            countBadge.className = 'learnpad-import-count-badge';
            countBadge.textContent = `${boardCount} ${labels.items}`;
            Object.assign(countBadge.style, {
                fontSize: '14px',
                fontWeight: '600',
                color: '#5C5E70',
                padding: '6px 12px',
                background: '#F5F5F5',
                borderRadius: '16px'
            });
            right.appendChild(countBadge);

            // Close button
            const closeBtn = document.createElement('button');
            closeBtn.className = 'learnpad-board-close cancel-drag';
            closeBtn.type = 'button';
            
            const closeIcon = document.createElement('img');
            closeIcon.src = './learnpad/images/close.svg';
            closeIcon.alt = 'close';
            closeIcon.width = 20;
            closeIcon.height = 20;
            closeBtn.appendChild(closeIcon);
            
            Object.assign(closeBtn.style, {
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background 0.2s',
                borderRadius: '4px'
            });

            closeBtn.addEventListener('mouseenter', () => {
                closeBtn.style.background = '#F5F5F5';
            });
            closeBtn.addEventListener('mouseleave', () => {
                closeBtn.style.background = 'transparent';
            });

            right.appendChild(closeBtn);
            header.appendChild(right);

            return header;
        }

        createImportSearchBar() {
            const labels = this.getLabels();
            const container = document.createElement('div');
            container.className = 'learnpad-import-search';
            Object.assign(container.style, {
                padding: '16px 24px',
                borderBottom: '1px solid #e0e0e0',
                display: 'flex',
                gap: '12px',
                alignItems: 'center',
                background: 'white'
            });

            // Input wrapper
            const inputWrapper = document.createElement('div');
            Object.assign(inputWrapper.style, {
                flex: '1',
                position: 'relative',
                display: 'flex',
                alignItems: 'center'
            });

            const input = document.createElement('input');
            input.type = 'text';
            input.placeholder = labels.searchPlaceholder || 'ค้นหาจากชื่อ LearnPad/ชื่อหน้า';
            input.value = this.importSearchText || '';
            Object.assign(input.style, {
                width: '100%',
                padding: '8px 48px 8px 12px',
                border: '1px solid #d9d9d9',
                borderRadius: '6px',
                fontSize: '14px',
                height: '38px',
                boxSizing: 'border-box'
            });

            // Clear button (X icon)
            const clearBtn = document.createElement('button');
            clearBtn.type = 'button';
            clearBtn.innerHTML = '×';
            Object.assign(clearBtn.style, {
                position: 'absolute',
                right: '36px',
                background: 'transparent',
                border: 'none',
                fontSize: '20px',
                color: '#999',
                cursor: 'pointer',
                padding: '0',
                width: '20px',
                height: '20px',
                display: this.importSearchText ? 'flex' : 'none',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.2s'
            });

            clearBtn.addEventListener('mouseenter', () => {
                clearBtn.style.color = '#333';
            });
            clearBtn.addEventListener('mouseleave', () => {
                clearBtn.style.color = '#999';
            });
            clearBtn.addEventListener('click', () => {
                this.importSearchText = '';
                input.value = '';
                clearBtn.style.display = 'none';
                this.renderImportBody();
            });

            // Search icon
            const searchIcon = document.createElement('img');
            searchIcon.src = './learnpad/images/assets-search-board.svg';
            searchIcon.alt = 'search';
            Object.assign(searchIcon.style, {
                position: 'absolute',
                right: '12px',
                width: '16px',
                height: '16px',
                pointerEvents: 'none',
                opacity: '0.5'
            });

            // Search on input
            input.addEventListener('input', (e) => {
                this.importSearchText = e.target.value;
                clearBtn.style.display = this.importSearchText ? 'flex' : 'none';
                this.renderImportBody();
            });

            inputWrapper.appendChild(input);
            inputWrapper.appendChild(clearBtn);
            inputWrapper.appendChild(searchIcon);
            container.appendChild(inputWrapper);

            // Page filter dropdown
            const filterDropdown = this.createImportPageFilterDropdown();
            container.appendChild(filterDropdown);

            // "Import All" button (red)
            const importAllBtn = document.createElement('button');
            importAllBtn.className = 'learnpad-import-all-btn';
            importAllBtn.type = 'button';
            importAllBtn.innerHTML = `
                <img src="./learnpad/images/assets-import-white.svg" alt="import" width="16" height="16" style="margin-right: 6px;" />
                ${labels.importAll || 'นำเข้า LearnPad ทั้งหมด'}
            `;
            Object.assign(importAllBtn.style, {
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '8px 16px',
                background: '#ED1C24',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontSize: '14px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'background 0.2s',
                height: '38px',
                boxSizing: 'border-box',
                whiteSpace: 'nowrap'
            });

            // Hover effect (will be managed by updateImportCount based on disabled state)
            importAllBtn.addEventListener('mouseenter', () => {
                if (!importAllBtn.disabled) {
                    importAllBtn.style.background = '#D91920';
                }
            });
            importAllBtn.addEventListener('mouseleave', () => {
                if (!importAllBtn.disabled) {
                    importAllBtn.style.background = '#ED1C24';
                }
            });
            
            importAllBtn.addEventListener('click', () => {
                // Only execute if not disabled
                if (!importAllBtn.disabled) {
                    this.handleImportAll();
                }
            });

            container.appendChild(importAllBtn);

            return container;
        }

        createImportPageFilterDropdown() {
            const labels = this.getLabels();
            
            // Get all slide keys from imported boards
            const allSlideKeys = this.getAllImportSlideKeys();
            
            // Initialize filter with all slides if empty
            if (this.importFilteredSlideKeys.length === 0) {
                this.importFilteredSlideKeys = [...allSlideKeys];
            }

            const filterContainer = document.createElement('div');
            Object.assign(filterContainer.style, {
                position: 'relative',
                display: 'inline-block'
            });

            // Get current filter text (multi-select)
            const getFilterText = () => {
                if (this.importFilteredSlideKeys.length === 0) {
                    return labels.allPages || labels.selectPage;
                } else if (this.importFilteredSlideKeys.length === allSlideKeys.length) {
                    return labels.allPages;
                } else if (this.importFilteredSlideKeys.length === 1) {
                    const slideNumber = this.importFilteredSlideKeys[0].replace('slide', '');
                    return `${labels.slide || 'Page'} ${slideNumber}`;
                } else {
                    // Format: ˹�� 1 + (3) or Page 1 + (3)
                    const sortedKeys = [...this.importFilteredSlideKeys].sort((a, b) => {
                        const aNum = parseInt(a.replace('slide', ''));
                        const bNum = parseInt(b.replace('slide', ''));
                        return aNum - bNum;
                    });
                    const firstSlideNumber = sortedKeys[0].replace('slide', '');
                    return `${labels.slide || 'Page'} ${firstSlideNumber} + (${this.importFilteredSlideKeys.length})`;
                }
            };

            const filterButton = document.createElement('button');
            filterButton.type = 'button';
            filterButton.className = 'learnpad-import-page-filter-button';
            Object.assign(filterButton.style, {
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                border: '1px solid #d9d9d9',
                borderRadius: '6px',
                background: 'white',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#333',
                transition: 'all 0.2s',
                height: '38px',
                boxSizing: 'border-box'
            });

            // Button text
            const buttonText = document.createElement('span');
            buttonText.textContent = getFilterText();
            filterButton.appendChild(buttonText);

            // Arrow icon
            const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            arrow.setAttribute('width', '16');
            arrow.setAttribute('height', '16');
            arrow.setAttribute('viewBox', '0 0 16 16');
            arrow.setAttribute('fill', 'currentColor');
            arrow.style.transition = 'transform 0.2s';
            const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            arrowPath.setAttribute('d', 'M4 6l4 4 4-4');
            arrowPath.setAttribute('stroke', 'currentColor');
            arrowPath.setAttribute('stroke-width', '2');
            arrowPath.setAttribute('fill', 'none');
            arrowPath.setAttribute('stroke-linecap', 'round');
            arrowPath.setAttribute('stroke-linejoin', 'round');
            arrow.appendChild(arrowPath);
            filterButton.appendChild(arrow);

            // Dropdown menu
            const filterMenu = document.createElement('div');
            Object.assign(filterMenu.style, {
                position: 'absolute',
                top: '100%',
                right: '0',
                marginTop: '4px',
                background: 'white',
                border: '1px solid #d9d9d9',
                borderRadius: '6px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                minWidth: '200px',
                maxHeight: '200px',
                overflowY: 'auto',
                zIndex: '1000',
                display: 'none'
            });

            // Store references
            this._importPageFilterMenu = filterMenu;
            this._importPageFilterArrow = arrow;

            // All Pages checkbox
            const allOption = this.createImportFilterOptionCheckbox('__all__', labels.allPages || '�ء˹��', allSlideKeys);
            filterMenu.appendChild(allOption);

            // Individual slide checkboxes with board counts
            allSlideKeys.forEach(slideKey => {
                const slideNumber = slideKey.replace('slide', '');
                const slideBoards = this.allImportBoards.filter(b => b.keyPage === slideKey);
                const label = `${labels.slide || 'Slide'} ${slideNumber} (${slideBoards.length})`;
                const option = this.createImportFilterOptionCheckbox(slideKey, label, allSlideKeys);
                filterMenu.appendChild(option);
            });

            // Toggle dropdown
            let isOpen = false;
            filterButton.addEventListener('click', (e) => {
                e.stopPropagation();
                isOpen = !isOpen;
                filterMenu.style.display = isOpen ? 'block' : 'none';
                arrow.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
            });

            // Close on outside click
            document.addEventListener('click', () => {
                if (isOpen) {
                    isOpen = false;
                    filterMenu.style.display = 'none';
                    arrow.style.transform = 'rotate(0deg)';
                }
            });

            // Store close handler for option clicks
            this.closeImportPageFilterDropdown = () => {
                isOpen = false;
                filterMenu.style.display = 'none';
                arrow.style.transform = 'rotate(0deg)';
            };

            // Add floating label
            const floatingLabel = document.createElement('span');
            floatingLabel.textContent = labels.slide || 'Page';
            Object.assign(floatingLabel.style, {
                position: 'absolute',
                top: '0',
                left: '12px',
                transform: 'translateY(-50%)',
                fontSize: '12px',
                color: '#666',
                background: 'white',
                padding: '0 4px',
                zIndex: '1',
                pointerEvents: 'none'
            });
            
            // Update button text when filter changes
            this.updateImportFilterButtonText = () => {
                buttonText.textContent = getFilterText();
            };

            filterContainer.appendChild(floatingLabel);
            filterContainer.appendChild(filterButton);
            filterContainer.appendChild(filterMenu);

            return filterContainer;
        }

        createImportFilterOptionCheckbox(slideKey, label, allSlideKeys) {
            const option = document.createElement('div');
            option.className = 'learnpad-import-filter-option';
            Object.assign(option.style, {
                width: '100%',
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#333',
                transition: 'background 0.2s',
                background: 'white'
            });

            // Checkbox
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            Object.assign(checkbox.style, {
                cursor: 'pointer',
                width: '16px',
                height: '16px',
                margin: '0',
                flexShrink: '0',
                accentColor: '#ED1C24',
                appearance: 'checkbox'
            });
            
            // Check if this option is selected
            if (slideKey === '__all__') {
                checkbox.checked = allSlideKeys.length > 0 && allSlideKeys.every(k => this.importFilteredSlideKeys.includes(k));
            } else {
                checkbox.checked = this.importFilteredSlideKeys.includes(slideKey);
            }

            // Label text
            const labelText = document.createElement('span');
            labelText.textContent = label;
            labelText.style.flex = '1';

            option.appendChild(checkbox);
            option.appendChild(labelText);

            // Hover effect
            option.addEventListener('mouseenter', () => {
                option.style.background = '#f5f5f5';
            });
            option.addEventListener('mouseleave', () => {
                option.style.background = 'white';
            });

            // Click handler
            option.addEventListener('click', (e) => {
                e.stopPropagation();
                
                if (slideKey === '__all__') {
                    // Toggle all
                    if (this.importFilteredSlideKeys.length === allSlideKeys.length) {
                        // All are selected -> Uncheck all
                        this.importFilteredSlideKeys = [];
                    } else {
                        // Not all selected -> Check all
                        this.importFilteredSlideKeys = [...allSlideKeys];
                    }
                } else {
                    // Toggle single
                    const index = this.importFilteredSlideKeys.indexOf(slideKey);
                    if (index > -1) {
                        this.importFilteredSlideKeys.splice(index, 1);
                    } else {
                        this.importFilteredSlideKeys.push(slideKey);
                    }
                }

                // Re-render body with new filter
                this.renderImportBody();

                // Update button text
                if (this.updateImportFilterButtonText) {
                    this.updateImportFilterButtonText();
                }

                // Update all checkboxes in dropdown
                this.updateImportFilterCheckboxes(allSlideKeys);
            });

            return option;
        }

        updateImportFilterCheckboxes(allSlideKeys) {
            if (!this._importPageFilterMenu) return;

            const options = this._importPageFilterMenu.querySelectorAll('div');
            options.forEach((option, index) => {
                const checkbox = option.querySelector('input[type="checkbox"]');
                if (!checkbox) return;

                if (index === 0) {
                    // "All" checkbox
                    checkbox.checked = allSlideKeys.length > 0 && allSlideKeys.every(k => this.importFilteredSlideKeys.includes(k));
                } else {
                    // Individual slide checkbox
                    const slideKey = allSlideKeys[index - 1];
                    checkbox.checked = this.importFilteredSlideKeys.includes(slideKey);
                }
            });
        }

        closeImportPageFilterDropdown() {
            if (this._importPageFilterMenu) {
                this._importPageFilterMenu.style.display = 'none';
            }
            if (this._importPageFilterArrow) {
                this._importPageFilterArrow.style.transform = 'rotate(0deg)';
            }
        }

        getAllImportSlideKeys() {
            if (!this.importData) return [];
            
            const boards = this.importData.boardData?.boards || [];
            const slideKeys = new Set();
            
            boards.forEach(board => {
                if (board.keyPage) {
                    slideKeys.add(board.keyPage);
                }
            });
            
            return Array.from(slideKeys).sort((a, b) => {
                const numA = parseInt(a.replace('slide', '')) || 0;
                const numB = parseInt(b.replace('slide', '')) || 0;
                return numA - numB;
            });
        }

        createImportBody() {
            const body = document.createElement('div');
            body.className = 'learnpad-import-body';
            Object.assign(body.style, {
                flex: '1',
                overflow: 'auto',
                padding: '16px 24px',
                background: '#FAFAFA'
            });

            return body;
        }

        createImportFooter() {
            const labels = this.getLabels();
            const footer = document.createElement('div');
            footer.className = 'learnpad-import-footer';
            Object.assign(footer.style, {
                padding: '20px 24px',
                borderTop: '1px solid #F0F0F0',
                background: 'white',
                borderRadius: '0 0 16px 16px',
                display: this.selectedBoards.size > 0 ? 'flex' : 'none', // Hide if no selection
                justifyContent: 'center',
                alignItems: 'center',
                gap: '12px'
            });

            // Cancel button
            const cancelBtn = document.createElement('button');
            cancelBtn.className = 'learnpad-board-cancel';
            cancelBtn.textContent = labels.cancel || '¡��ԡ';
            Object.assign(cancelBtn.style, {
                height: '44px',
                padding: '0 28px',
                borderRadius: '10px',
                border: '2px solid #5C5E70',
                background: 'transparent',
                color: '#5C5E70',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '16px',
                transition: 'all 0.2s'
            });

            cancelBtn.addEventListener('mouseenter', () => {
                cancelBtn.style.background = '#F5F5F5';
            });
            cancelBtn.addEventListener('mouseleave', () => {
                cancelBtn.style.background = 'transparent';
            });
            cancelBtn.addEventListener('click', () => {
                this.handleCancelSelection();
            });

            footer.appendChild(cancelBtn);

            // Import button
            const importBtn = document.createElement('button');
            importBtn.className = 'learnpad-board-import';
            importBtn.innerHTML = `<img src="./learnpad/images/assets-import-white.svg" alt="import" width="16" height="16" style="margin-right: 6px;" /><span>${labels.importSelected || '�����'} (<span class="learnpad-import-count">${this.selectedBoards.size}</span>)</span>`;
            Object.assign(importBtn.style, {
                height: '44px',
                padding: '0 28px',
                borderRadius: '10px',
                border: 'none',
                background: '#ED1C24',
                color: '#fff',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'background 0.2s'
            });

            importBtn.addEventListener('mouseenter', () => {
                importBtn.style.background = '#D91920';
            });
            importBtn.addEventListener('mouseleave', () => {
                importBtn.style.background = '#ED1C24';
            });

            footer.appendChild(importBtn);

            return footer;
        }

        // ===========================
        // Import Body Rendering
        // ===========================

        renderImportBody() {
            if (!this.importBodyElement) return;

            // Clear existing content
            this.importBodyElement.innerHTML = '';

            // Filter boards by selected slide keys
            let filteredBoards = this.allImportBoards;
            if (this.importFilteredSlideKeys.length > 0) {
                filteredBoards = this.allImportBoards.filter(board => 
                    this.importFilteredSlideKeys.includes(board.keyPage)
                );
            }

            // Convert Set to Array for renderer compatibility
            const selectedBoardsArray = Array.from(this.selectedBoards);

            // Create renderer instance with Import-specific callbacks
            const renderer = new LearnpadBoardListRenderer({
                boards: filteredBoards,
                selectedBoards: selectedBoardsArray,
                searchText: this.importSearchText,
                currentLanguage: this.getCurrentLanguage(),
                pageByGroup: this.pageByGroup, // Pagination tracking by slide group
                itemsPerPage: this.itemsPerPage, // 4 boards per page (matches TOC)
                getLabels: () => this.getLabels(),
                showCheckboxes: true,
                useCurrentDate: true, // Show current date in import preview (not old timestamp from file)
                
                // Import-specific: Checkbox toggle callback
                onCheckboxChange: (boardId, checked) => {
                    if (checked) {
                        this.selectedBoards.add(boardId);
                    } else {
                        this.selectedBoards.delete(boardId);
                    }
                    this.updateImportCount();
                },
                
                // Import-specific: Card click callback (no navigation, just toggle selection)
                onCardClick: (board, slideKey) => {
                    // Toggle selection on card click
                    if (this.selectedBoards.has(board.boardId)) {
                        this.selectedBoards.delete(board.boardId);
                    } else {
                        this.selectedBoards.add(board.boardId);
                    }
                    this.updateImportCount();
                    // Update renderer checkboxes
                    if (this.importRenderer && typeof this.importRenderer.updateCheckboxes === 'function') {
                        this.importRenderer.updateCheckboxes(Array.from(this.selectedBoards));
                    }
                },
                
                // Import-specific: Pagination callback (track page changes by slide group)
                onPageChange: (slideKey, newPage) => {
                    this.pageByGroup[slideKey] = newPage;
                }
            });

            // Keep renderer reference for updating checkboxes
            this.importRenderer = renderer;

            // Use renderer to create board list
            renderer.render(this.importBodyElement);
        }

        // ===========================
        // Import Helper Methods
        // ===========================

        getSlideName(slideKey) {
            const labels = this.getLabels();
            if (!slideKey || slideKey === '_ungrouped') {
                return labels.ungrouped || '����к�˹��';
            }
            const slideIndex = this.getSlideIndex(slideKey);
            return `${labels.slide || '˹��'} ${slideIndex}`;
        }

        getSlideIndex(slideKey) {
            if (!slideKey || slideKey === '_ungrouped') return 999999;
            const match = slideKey.match(/\d+/);
            return match ? parseInt(match[0]) : 999999;
        }

        updateAllImportCheckboxes() {
            // Update renderer checkboxes instead of manual DOM update
            if (this.importRenderer && typeof this.importRenderer.updateCheckboxes === 'function') {
                this.importRenderer.updateCheckboxes(Array.from(this.selectedBoards));
            }
        }

        handleImportAll() {
            // Check if there are any boards to import
            if (!this.allImportBoards || this.allImportBoards.length === 0) {
                this.showErrorToast(this.getLabels().noBoardsToImport);
                return;
            }

            // Select all boards
            this.selectedBoards = new Set(this.allImportBoards.map(b => b.boardId));
            
            // Update UI
            this.updateImportCount();
            this.updateAllImportCheckboxes();
            
            // Execute import
            this.executeImport();
        }

        makeImportModalDraggable(modal, header) {
            let isDragging = false;
            let startX, startY, startLeft, startTop;

            const onMouseDown = (e) => {
                // Only drag from draggable-handle, not from buttons
                if (!e.target.closest('.draggable-handle')) return;
                if (e.target.closest('.cancel-drag')) return;

                isDragging = true;
                startX = e.clientX;
                startY = e.clientY;

                const rect = modal.getBoundingClientRect();
                const viewportWidth = window.innerWidth;
                const viewportHeight = window.innerHeight;

                startLeft = rect.left + rect.width / 2;
                startTop = rect.top + rect.height / 2;

                modal.style.transition = 'none';
                document.body.style.cursor = 'move';
                document.body.style.userSelect = 'none';

                document.addEventListener('mousemove', onMouseMove);
                document.addEventListener('mouseup', onMouseUp);
            };

            const onMouseMove = (e) => {
                if (!isDragging) return;

                const dx = e.clientX - startX;
                const dy = e.clientY - startY;

                const newLeft = startLeft + dx;
                const newTop = startTop + dy;

                modal.style.left = `${newLeft}px`;
                modal.style.top = `${newTop}px`;
                modal.style.transform = 'translate(-50%, -50%)';
            };

            const onMouseUp = () => {
                if (!isDragging) return;

                isDragging = false;
                modal.style.transition = '';
                document.body.style.cursor = '';
                document.body.style.userSelect = '';

                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
            };

            header.addEventListener('mousedown', onMouseDown);
        }

        attachBoardSelectionListeners(overlay, modal) {
            // Close button
            const closeBtn = modal.querySelector('.learnpad-board-close');
            if (closeBtn) {
                closeBtn.addEventListener('click', () => {
                    this.closeBoardSelectionModal();
                });
            }

            // Import button
            const importBtn = modal.querySelector('.learnpad-board-import');
            if (importBtn) {
                importBtn.addEventListener('click', async () => {
                    await this.executeImport();
                });
            }

            // Close on overlay click (optional)
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    // Uncomment if you want to close on overlay click
                    // this.closeBoardSelectionModal();
                }
            });
        }

        handleCancelSelection() {
            if (!this.boardSelectionModal) return;
            
            // Clear all selections
            this.selectedBoards.clear();
            
            // Update checkboxes via renderer
            if (this.importRenderer && typeof this.importRenderer.updateCheckboxes === 'function') {
                this.importRenderer.updateCheckboxes([]);
            }
            
            // Update count and hide footer
            this.updateImportCount();
        }

        updateImportCount() {
            if (!this.boardSelectionModal) return;
            
            const countSpan = this.boardSelectionModal.querySelector('.learnpad-import-count');
            if (countSpan) {
                countSpan.textContent = this.selectedBoards.size;
            }

            // Show/hide footer based on selection
            const footer = this.boardSelectionModal.querySelector('.learnpad-import-footer');
            if (footer) {
                footer.style.display = this.selectedBoards.size > 0 ? 'flex' : 'none';
            }
            
            // Update "Import All" button state
            // CRITICAL: Disable when at least 1 card is selected (prevent confusion)
            const importAllBtn = this.boardSelectionModal.querySelector('.learnpad-import-all-btn');
            if (importAllBtn) {
                const hasSelection = this.selectedBoards.size > 0;
                
                // Toggle disabled state
                importAllBtn.disabled = hasSelection;
                
                // Update button appearance
                if (hasSelection) {
                    // Disabled state: gray background, not-allowed cursor
                    importAllBtn.style.background = '#9CA3AF'; // Gray 400
                    importAllBtn.style.cursor = 'not-allowed';
                    importAllBtn.style.opacity = '0.6';
                } else {
                    // Enabled state: red background, pointer cursor
                    importAllBtn.style.background = '#ED1C24';
                    importAllBtn.style.cursor = 'pointer';
                    importAllBtn.style.opacity = '1';
                }
                
                // Remove hover effect when disabled
                if (hasSelection) {
                    importAllBtn.onmouseenter = null;
                    importAllBtn.onmouseleave = null;
                } else {
                    // Restore hover effect
                    importAllBtn.onmouseenter = () => {
                        if (!importAllBtn.disabled) {
                            importAllBtn.style.background = '#D91920';
                        }
                    };
                    importAllBtn.onmouseleave = () => {
                        if (!importAllBtn.disabled) {
                            importAllBtn.style.background = '#ED1C24';
                        }
                    };
                }
            }
        }

        closeBoardSelectionModal() {
            if (this.boardSelectionOverlay) {
                this.boardSelectionOverlay.remove();
            }
            this.boardSelectionModal = null;
            this.boardSelectionOverlay = null;
            this.importBodyElement = null;
            this.selectedBoards = null;
            this.importData = null;
            this.allImportBoards = null;
            this.importSearchText = '';
            this.importFilteredSlideKeys = [];
            this.importRenderer = null; // Clean up renderer reference
        }

        // ===========================
        // Import Progress Modal
        // ===========================

        showImportProgressModal() {
            const labels = this.getLabels();

            // Create modal overlay
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-import-progress-overlay';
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
                z-index: 9999999;
            `;

            // Create modal
            const modal = document.createElement('div');
            modal.className = 'learnpad-import-progress-modal';
            modal.style.cssText = `
                background: white;
                border-radius: 16px;
                width: 90%;
                max-width: 380px;
                padding: 40px 30px;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.06), 0 6px 12px rgba(0, 0, 0, 0.04);
                position: relative;
                text-align: center;
            `;

            modal.innerHTML = `
                <div style="display: flex; flex-direction: column; align-items: center; gap: 16px;">
                    <!-- Loading Icon -->
                    <div class="learnpad-import-spinner" style="
                        width: 80px;
                        height: 80px;
                        animation: spin 1s linear infinite;
                    ">
                        <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                            <circle cx="40" cy="40" r="35" stroke="#ECECEC" stroke-width="6"/>
                            <path d="M40 5 A35 35 0 0 1 75 40" stroke="#E53935" stroke-width="6" stroke-linecap="round"/>
                        </svg>
                    </div>

                    <!-- Progress Text -->
                    <div style="display: flex; align-items: center; justify-content: space-between; width: 100%;">
                        <span class="learnpad-import-progress-text" style="
                            color: #5C5E70;
                            font-size: 14px;
                            text-align: left;
                        ">${labels.importing}</span>
                        <strong class="learnpad-import-progress-percent" style="
                            color: #E53935;
                            font-size: 14px;
                        ">0%</strong>
                    </div>

                    <!-- Progress Bar -->
                    <div style="
                        width: 100%;
                        height: 6px;
                        background: #ECECEC;
                        border-radius: 3px;
                        overflow: hidden;
                    ">
                        <div class="learnpad-import-progress-bar" style="
                            height: 100%;
                            background: #E53935;
                            width: 0%;
                            transition: width 0.3s ease;
                        "></div>
                    </div>
                </div>

                <style>
                    @keyframes spin {
                        from { transform: rotate(0deg); }
                        to { transform: rotate(360deg); }
                    }
                </style>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            this.importProgressModal = { overlay, modal };
        }

        updateImportProgress(percent, message) {
            if (!this.importProgressModal) return;

            const { modal } = this.importProgressModal;
            const percentText = modal.querySelector('.learnpad-import-progress-percent');
            const progressBar = modal.querySelector('.learnpad-import-progress-bar');
            const progressText = modal.querySelector('.learnpad-import-progress-text');

            if (percentText) {
                percentText.textContent = `${Math.round(percent)}%`;
            }

            if (progressBar) {
                progressBar.style.width = `${percent}%`;
            }

            if (progressText && message) {
                progressText.textContent = message;
            }
        }

        closeImportProgressModal() {
            if (this.importProgressModal) {
                const { overlay } = this.importProgressModal;
                if (overlay && overlay.parentNode) {
                    overlay.remove();
                }
                this.importProgressModal = null;
            }
        }

        // ===========================
        // Storage Limit Check
        // ===========================
        
        /**
         * Check if importing would exceed localStorage limit
         * Calculate size including existing data + new data + localStorage overhead
         * Matches Aksorn Tool implementation
         */
        checkStorageLimit(boardsToImport) {
            try {
                const boards = boardsToImport || [];

                // Calculate size of data to import INCLUDING all shapes
                const importDataSizeMB = new Blob([JSON.stringify(boards)]).size / 1024 / 1024;

                // Get EXISTING whiteboards that will be merged with new imports
                const existingBoards = this.storage.getAllBoards() || [];
                const existingDataSizeMB = new Blob([JSON.stringify(existingBoards)]).size / 1024 / 1024;

                // Add 30% overhead for localStorage (keys, JSON stringification, escaping, browser overhead)
                const OVERHEAD_MULTIPLIER = 1.3;
                const importWithOverhead = importDataSizeMB * OVERHEAD_MULTIPLIER;
                const existingWithOverhead = existingDataSizeMB * OVERHEAD_MULTIPLIER;
                const totalAfterImportMB = existingWithOverhead + importWithOverhead;

                // Use conservative limit (3.2MB instead of 5MB for safety margin)
                const SAFE_LIMIT_MB = 3.2;

                // Check if total would exceed safe limit
                if (totalAfterImportMB > SAFE_LIMIT_MB) {
                    const labels = this.getLabels();
                    this.showErrorToast(labels.importErrorQuotaExceeded || 'Storage limit exceeded');
                    return false;
                }

                return true;
            } catch (error) {
                console.error('[LearnPad Import] Error checking storage limit:', error);
                return false;
            }
        }

        // ===========================
        // Import Progress Modal
        // ===========================

        async executeImport() {
            // Save data before closing modal (which nulls these properties)
            const selectedBoardIds = Array.from(this.selectedBoards);
            const importData = this.importData;
            
            console.log('[LearnPad SaveImport] executeImport (second) - importData.images:', importData.images ? Object.keys(importData.images).length : 0);
            
            // Filter selected boards BEFORE storage check
            const boardsToImport = importData.boardData.boards.filter(b => 
                selectedBoardIds.includes(b.boardId)
            );
            
            // CRITICAL: Check storage limit before proceeding
            if (!this.checkStorageLimit(boardsToImport)) {
                return; // Stop import if storage limit exceeded
            }
            
            // Close modal
            this.closeBoardSelectionModal();
            
            try {
                // Show progress modal
                this.showImportProgressModal();
                
                // Filter selected boards
                const filteredData = {
                    ...importData,
                    boardData: {
                        boards: boardsToImport // Use pre-filtered boards
                    },
                    images: importData.images || {} // Include images
                };
                
                console.log('[LearnPad SaveImport] filteredData.images (second):', Object.keys(filteredData.images).length);
                
                // Import boards
                const result = await this.fileIO.importBoards(filteredData);
                
                // Close progress modal
                this.closeImportProgressModal();
                
                if (result.success) {
                    this.showImportSuccessModal(result);
                    
                    // Dispatch event to refresh UI
                    window.dispatchEvent(new CustomEvent('learnpad:import:success', {
                        detail: result
                    }));
                }
            } catch (err) {
                // Close progress modal
                this.closeImportProgressModal();
                
                console.error('[LearnPad SaveImport] Import execution failed:', err);
                this.showErrorToast('Import �������: ���ͧ�ҡ�ա�õ�Ǩ�ͺ������١��ͧ��������������');
            }
        }

        // ===========================
        // Import Progress Modal
        // ===========================

        showImportProgressModal() {
            const labels = this.getLabels();

            // Create modal overlay
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-import-progress-overlay';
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
                z-index: 9999999;
            `;

            // Create modal
            const modal = document.createElement('div');
            modal.className = 'learnpad-import-progress-modal';
            modal.style.cssText = `
                background: white;
                border-radius: 16px;
                width: 90%;
                max-width: 380px;
                padding: 40px 30px;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.06), 0 6px 12px rgba(0, 0, 0, 0.04);
                position: relative;
                text-align: center;
            `;

            modal.innerHTML = `
                <div style="display: flex; flex-direction: column; align-items: center; gap: 16px;">
                    <!-- Loading Icon -->
                    <div class="learnpad-import-spinner" style="
                        width: 80px;
                        height: 80px;
                        animation: spin 1s linear infinite;
                    ">
                        <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                            <circle cx="40" cy="40" r="35" stroke="#ECECEC" stroke-width="6"/>
                            <path d="M40 5 A35 35 0 0 1 75 40" stroke="#E53935" stroke-width="6" stroke-linecap="round"/>
                        </svg>
                    </div>

                    <!-- Progress Text -->
                    <div style="display: flex; align-items: center; justify-content: space-between; width: 100%;">
                        <span class="learnpad-import-progress-text" style="
                            color: #5C5E70;
                            font-size: 14px;
                            text-align: left;
                        ">${labels.importing}</span>
                        <strong class="learnpad-import-progress-percent" style="
                            color: #E53935;
                            font-size: 14px;
                        ">0%</strong>
                    </div>

                    <!-- Progress Bar -->
                    <div style="
                        width: 100%;
                        height: 6px;
                        background: #ECECEC;
                        border-radius: 3px;
                        overflow: hidden;
                    ">
                        <div class="learnpad-import-progress-bar" style="
                            height: 100%;
                            background: #E53935;
                            width: 0%;
                            transition: width 0.3s ease;
                        "></div>
                    </div>
                </div>

                <style>
                    @keyframes spin {
                        from { transform: rotate(0deg); }
                        to { transform: rotate(360deg); }
                    }
                </style>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            this.importProgressModal = { overlay, modal };
        }

        updateImportProgress(percent, message) {
            if (!this.importProgressModal) return;

            const { modal } = this.importProgressModal;
            const percentText = modal.querySelector('.learnpad-import-progress-percent');
            const progressBar = modal.querySelector('.learnpad-import-progress-bar');
            const progressText = modal.querySelector('.learnpad-import-progress-text');

            if (percentText) {
                percentText.textContent = `${Math.round(percent)}%`;
            }

            if (progressBar) {
                progressBar.style.width = `${percent}%`;
            }

            if (progressText && message) {
                progressText.textContent = message;
            }
        }

        closeImportProgressModal() {
            if (this.importProgressModal) {
                const { overlay } = this.importProgressModal;
                if (overlay && overlay.parentNode) {
                    overlay.remove();
                }
                this.importProgressModal = null;
            }
        }

        showImportSuccessNotification(result) {
            const labels = this.getLabels();
            const message = `${labels.importSuccess}: ${result.count} board(s), ${result.images} image(s)`;
            
            // Simple notification (could be enhanced)
            this.showNotification(message);
        }

        showImportSuccessModal(result) {
            const labels = this.getLabels();

            // Create modal overlay
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-success-modal-overlay';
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
                z-index: 9999999;
            `;

            // Create modal
            const modal = document.createElement('div');
            modal.className = 'learnpad-success-modal';
            modal.style.cssText = `
                background: white;
                border-radius: 16px;
                width: 90%;
                max-width: 420px;
                padding: 40px 30px;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
                position: relative;
                text-align: center;
            `;

            modal.innerHTML = `
                <div style="display: flex; flex-direction: column; align-items: center; gap: 16px;">
                    <!-- Success Icon -->
                    <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
                        <circle cx="40" cy="40" r="40" fill="#E8F5E9"/>
                        <circle cx="40" cy="40" r="28" fill="#6FCF97"/>
                        <path d="M32 40L37 45L48 34" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>

                    <!-- Title -->
                    <h3 style="
                        margin: 0;
                        font-size: 20px;
                        font-weight: 700;
                        color: #1F2330;
                    ">${labels.importSuccessTitle || '����� LearnPad ������͡�������'}</h3>

                    <!-- Message -->
                    <p style="
                        margin: 0;
                        font-size: 14px;
                        color: #5C5E70;
                        line-height: 1.6;
                    ">${labels.importSuccessMessage || '�к���ӡ�ù���� LearnPad ������͡�������<br>����ö��Ǩ�ͺ��¡�� LearnPad ������<br>����������úѭ LearnPad'}</p>

                    <!-- OK Button -->
                    <button class="learnpad-success-ok" style="
                        margin-top: 8px;
                        height: 44px;
                        padding: 0 48px;
                        border-radius: 10px;
                        border: none;
                        background: #ED1C24;
                        color: #fff;
                        cursor: pointer;
                        font-weight: 700;
                        font-size: 16px;
                        transition: background 0.2s;
                    ">${labels.ok || '��ŧ'}</button>
                </div>
            `;

            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            // Attach event listeners
            const okBtn = modal.querySelector('.learnpad-success-ok');
            if (okBtn) {
                okBtn.addEventListener('click', () => {
                    overlay.remove();
                });

                // Hover effect
                okBtn.addEventListener('mouseenter', () => {
                    okBtn.style.background = '#D91920';
                });
                okBtn.addEventListener('mouseleave', () => {
                    okBtn.style.background = '#ED1C24';
                });
            }

            // Close on overlay click
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    overlay.remove();
                }
            });
        }

        showErrorToast(message) {
            // Create toast element
            const toast = document.createElement('div');
            toast.className = 'learnpad-error-toast';
            toast.style.cssText = `
                position: fixed;
                top: 80px;
                left: 50%;
                transform: translateX(-50%);
                background: #FFF;
                padding: 16px 24px;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                z-index: 99999999;
                display: flex;
                align-items: center;
                gap: 12px;
                min-width: 320px;
                max-width: 500px;
                animation: slideDown 0.3s ease;
            `;

            toast.innerHTML = `
                <!-- Error Icon -->
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style="flex-shrink: 0;">
                    <circle cx="12" cy="12" r="10" fill="#E53935"/>
                    <path d="M8 8L16 16M16 8L8 16" stroke="white" stroke-width="2" stroke-linecap="round"/>
                </svg>

                <!-- Message -->
                <span style="
                    flex: 1;
                    font-size: 14px;
                    color: #1F2330;
                    font-weight: 500;
                ">${message}</span>

                <style>
                    @keyframes slideDown {
                        from {
                            opacity: 0;
                            transform: translateX(-50%) translateY(-20px);
                        }
                        to {
                            opacity: 1;
                            transform: translateX(-50%) translateY(0);
                        }
                    }
                </style>
            `;

            document.body.appendChild(toast);

            // Auto-remove after 3 seconds
            setTimeout(() => {
                toast.style.animation = 'slideDown 0.3s ease reverse';
                setTimeout(() => {
                    toast.remove();
                }, 300);
            }, 3000);
        }

        showLoadingToast(message) {
            // Remove any existing loading toast
            this.hideLoadingToast();
            
            // Create loading toast
            const toast = document.createElement('div');
            toast.className = 'learnpad-loading-toast';
            toast.style.cssText = `
                position: fixed;
                top: 80px;
                left: 50%;
                transform: translateX(-50%);
                background: #FFF;
                padding: 16px 24px;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                z-index: 99999999;
                display: flex;
                align-items: center;
                gap: 12px;
                min-width: 320px;
                animation: slideDown 0.3s ease;
            `;

            toast.innerHTML = `
                <!-- Loading Spinner -->
                <div style="
                    width: 24px;
                    height: 24px;
                    border: 3px solid #f3f4f6;
                    border-top: 3px solid #ED1C24;
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                    flex-shrink: 0;
                "></div>

                <!-- Message -->
                <span style="
                    flex: 1;
                    font-size: 14px;
                    color: #1F2330;
                    font-weight: 500;
                ">${message}</span>

                <style>
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                    @keyframes slideDown {
                        from {
                            opacity: 0;
                            transform: translateX(-50%) translateY(-20px);
                        }
                        to {
                            opacity: 1;
                            transform: translateX(-50%) translateY(0);
                        }
                    }
                </style>
            `;

            document.body.appendChild(toast);
            this.loadingToast = toast;
        }

        hideLoadingToast() {
            if (this.loadingToast) {
                this.loadingToast.style.animation = 'slideDown 0.3s ease reverse';
                setTimeout(() => {
                    if (this.loadingToast) {
                        this.loadingToast.remove();
                        this.loadingToast = null;
                    }
                }, 300);
            }
        }

        showDecryptingIndicator() {
            const labels = this.getLabels();
            
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-decrypting-overlay';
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
                z-index: 9999999;
            `;

            overlay.innerHTML = `
                <div style="
                    background: white;
                    border-radius: 12px;
                    padding: 24px 32px;
                    display: flex;
                    align-items: center;
                    gap: 16px;
                ">
                    <div style="
                        width: 24px;
                        height: 24px;
                        border: 3px solid #ECECEC;
                        border-top-color: #ED1C24;
                        border-radius: 50%;
                        animation: spin 0.8s linear infinite;
                    "></div>
                    <span style="font-size: 14px; color: #5C5E70;">${labels.decrypting || '���ѧ�ʹ����...'}</span>
                </div>
                <style>
                    @keyframes spin {
                        to { transform: rotate(360deg); }
                    }
                </style>
            `;

            document.body.appendChild(overlay);
            this.decryptingOverlay = overlay;
        }

        hideDecryptingIndicator() {
            if (this.decryptingOverlay) {
                this.decryptingOverlay.remove();
                this.decryptingOverlay = null;
            }
        }

        showNotification(message) {
            // Create notification element
            const notification = document.createElement('div');
            notification.style.cssText = `
                position: fixed;
                top: 80px;
                left: 50%;
                transform: translateX(-50%);
                background: #323232;
                color: white;
                padding: 12px 24px;
                border-radius: 8px;
                font-size: 14px;
                z-index: 999999;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            `;
            notification.textContent = message;
            
            document.body.appendChild(notification);
            
            // Auto-remove after 3 seconds
            setTimeout(() => {
                notification.remove();
            }, 3000);
        }

        // ===========================
        // Utilities
        // ===========================
        
        // DEPRECATED: Old method kept for backward compatibility
        // New code should use getLabels() defined in constructor section
        getCurrentLanguage() {
            // Always read from LearnpadAuth for latest language
            return window.LearnpadAuth?.getLanguage?.() || this.currentLanguage || 'th';
        }
    }

    // ===========================
    // Initialize
    // ===========================
    
    window.LearnpadImportManager = LearnpadImportManager;
    window.learnpadImport = new LearnpadImportManager();
    
    console.log('[LearnPad Import] Module loaded');

})();
